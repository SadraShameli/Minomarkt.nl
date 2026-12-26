import { setTimeout as wait } from 'node:timers/promises';

import type { MedusaContainer } from '@medusajs/framework/types';
import { GooglePermission } from '@minomarkt/shared/settings/google';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import type { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';

import {
    askGoogle,
    type GoogleCall,
    googleClient,
} from '../../lib/google/client.ts';
import {
    GoogleAction,
    readGoogleFault,
} from '../../lib/google/errors.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import {
    forgetSettings,
    readSettings,
} from '../../modules/system/settings/read.ts';
import {
    CONTENT_LANGUAGE,
    FEED_LABEL,
    type GoogleProduct,
} from './build-product.ts';

const MERCHANT_API = 'https://merchantapi.googleapis.com';
const SOURCE_NAME = 'Webwinkel';
const COUNTRY = 'NL';
const API_INPUT = 'API';
const MOST_AT_ONCE = 1000;
const MOST_TRIES_AGAIN = 2;
const LONGEST_WAIT_SECONDS = 60;
const OLDER_VERSION = 409;
const NOT_FOUND = 404;

const WAITS_AS_ASKED = {
    httpMethodsToRetry: ['GET', 'POST', 'DELETE'],
    noResponseRetries: 0,
    retry: MOST_TRIES_AGAIN,
    retryBackoff: async (
        error: { response?: { headers: Headers } },
        usualMs: number,
    ): Promise<void> => {
        const asked = Number(error.response?.headers.get('retry-after'));
        await wait(
            asked > 0
                ? Math.min(asked, LONGEST_WAIT_SECONDS) * 1000
                : usualMs,
        );
    },
    statusCodesToRetry: [
        [429, 429],
        [500, 599],
    ],
};

const Source = z.object({
    dataSourceId: z.string().regex(/^\d+$/),
    input: z.string().optional(),
    primaryProductDataSource: z
        .object({
            contentLanguage: z.string().optional(),
            feedLabel: z.string().optional(),
        })
        .optional(),
});

const Sources = z.object({
    dataSources: z.array(Source).default([]),
    nextPageToken: z.string().optional(),
});

const Judged = z.object({
    nextPageToken: z.string().optional(),
    products: z
        .array(
            z.object({
                offerId: z.string(),
                productStatus: z
                    .object({
                        itemLevelIssues: z
                            .array(
                                z.object({
                                    description: z.string().default(''),
                                    severity: z.string().optional(),
                                }),
                            )
                            .default([]),
                    })
                    .prefault({}),
            }),
        )
        .default([]),
});

export type JudgedProduct = z.infer<typeof Judged>['products'][number];

export interface Merchant {
    readonly accountId: string;
    readonly client: OAuth2Client;
    readonly dataSource: string;
}

export const InsertResult = {
    Older: 'older',
    Taken: 'taken',
} as const;

export type InsertResult = (typeof InsertResult)[keyof typeof InsertResult];

function ask<Shape extends z.ZodType>(
    client: OAuth2Client,
    call: GoogleCall<Shape>,
): Promise<z.output<Shape>> {
    return askGoogle(client, { ...call, retryConfig: WAITS_AS_ASKED });
}

function statusOf(error: unknown): number | null {
    return readGoogleFault(error)?.status ?? null;
}

async function readPages<Page extends { nextPageToken?: string }>(
    read: (pageToken: string) => Promise<Page>,
): Promise<Page[]> {
    const pages: Page[] = [];
    let token = '';
    do {
        const page = await read(token);
        pages.push(page);
        token = page.nextPageToken ?? '';
    } while (token !== '');
    return pages;
}

function pageOf(address: string, pageToken: string): string {
    const page = new URL(address);
    page.searchParams.set('pageSize', String(MOST_AT_ONCE));
    if (pageToken !== '') {
        page.searchParams.set('pageToken', pageToken);
    }
    return page.href;
}

async function findSource(
    client: OAuth2Client,
    accountId: string,
): Promise<string | null> {
    const url = `${MERCHANT_API}/datasources/v1/accounts/${accountId}/dataSources`;
    const pages = await readPages((token) =>
        ask(client, {
            action: GoogleAction.FindSource,
            shape: Sources,
            url: pageOf(url, token),
        }),
    );
    const found = pages
        .flatMap(({ dataSources }) => dataSources)
        .find(
            ({ input, primaryProductDataSource: primary }) =>
                input === API_INPUT &&
                primary?.contentLanguage === CONTENT_LANGUAGE &&
                primary.feedLabel === FEED_LABEL,
        );
    return found?.dataSourceId ?? null;
}

async function makeSource(
    client: OAuth2Client,
    accountId: string,
): Promise<string> {
    const { dataSourceId } = await ask(client, {
        action: GoogleAction.MakeSource,
        data: {
            displayName: SOURCE_NAME,
            primaryProductDataSource: {
                contentLanguage: CONTENT_LANGUAGE,
                countries: [COUNTRY],
                feedLabel: FEED_LABEL,
            },
        },
        method: 'POST',
        shape: Source,
        url: `${MERCHANT_API}/datasources/v1/accounts/${accountId}/dataSources`,
    });
    return dataSourceId;
}

async function saveSource(
    scope: MedusaContainer,
    merchantDataSource: string,
): Promise<void> {
    await scope.resolve<SystemService>(SYSTEM_MODULE).changeSetting({
        change: (stored) => ({ ...stored, merchantDataSource }),
        group: SettingGroup.Google,
        person: null,
    });
    forgetSettings(SettingGroup.Google);
}

export async function openMerchant(
    scope: MedusaContainer,
): Promise<Merchant | null> {
    const { merchantAccountId: accountId, merchantDataSource: known } =
        await readSettings(SettingGroup.Google, { fresh: true });
    if (accountId === '') {
        return null;
    }
    const client = await googleClient(GooglePermission.MerchantCenter);
    if (known !== '') {
        return { accountId, client, dataSource: known };
    }
    const dataSource =
        (await findSource(client, accountId)) ??
        (await makeSource(client, accountId));
    await saveSource(scope, dataSource);
    return { accountId, client, dataSource };
}

function withSource(
    path: string,
    { accountId, dataSource }: Merchant,
): string {
    const url = new URL(
        `${MERCHANT_API}/products/v1/accounts/${accountId}/${path}`,
    );
    url.searchParams.set(
        'dataSource',
        `accounts/${accountId}/dataSources/${dataSource}`,
    );
    return url.href;
}

export async function insertProduct(
    scope: MedusaContainer,
    merchant: Merchant,
    product: GoogleProduct,
    readAt: Date,
): Promise<InsertResult> {
    try {
        await ask(merchant.client, {
            action: GoogleAction.SendProduct,
            data: { ...product, versionNumber: String(readAt.getTime()) },
            method: 'POST',
            shape: z.looseObject({}),
            url: withSource('productInputs:insert', merchant),
        });
        return InsertResult.Taken;
    } catch (error) {
        const status = statusOf(error);
        if (status === OLDER_VERSION) {
            return InsertResult.Older;
        }
        if (status === NOT_FOUND) {
            await saveSource(scope, '');
        }
        throw error;
    }
}

export async function deleteProduct(
    merchant: Merchant,
    offerId: string,
): Promise<void> {
    const name = [CONTENT_LANGUAGE, FEED_LABEL, offerId].join('~');
    try {
        await ask(merchant.client, {
            action: GoogleAction.RemoveProduct,
            method: 'DELETE',
            shape: z.unknown(),
            url: withSource(
                `productInputs/${encodeURIComponent(name)}`,
                merchant,
            ),
        });
    } catch (error) {
        if (statusOf(error) !== NOT_FOUND) {
            throw error;
        }
    }
}

export async function readJudged({
    accountId,
    client,
}: Merchant): Promise<JudgedProduct[]> {
    const url = `${MERCHANT_API}/products/v1/accounts/${accountId}/products`;
    const pages = await readPages((token) =>
        ask(client, {
            action: GoogleAction.ReadProducts,
            shape: Judged,
            url: pageOf(url, token),
        }),
    );
    return pages.flatMap(({ products }) => products);
}
