import { asValue } from '@medusajs/framework/awilix';
import { createMedusaContainer } from '@medusajs/framework/utils';
import { sentAddress, sentBody } from '@minomarkt/medusa/tests/sent-request';
import { OAuth2Client } from 'google-auth-library';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SettingChange } from '~/modules/system/service';
import {
    deleteProduct,
    insertProduct,
    openMerchant,
} from '~/workflows/google/merchant-center';

import { dishesFor, MERCHANT_SETTINGS } from './pretend-merchant.ts';

const calls = vi.hoisted(() => ({
    changeSetting: vi.fn<(change: SettingChange) => unknown>(),
    googleClient: vi.fn(),
    readSettings: vi.fn(),
}));

vi.mock('~/lib/google/client', async (original) => ({
    ...(await original<object>()),
    googleClient: calls.googleClient,
}));
vi.mock('~/modules/system/settings/read', () => ({
    forgetSettings: vi.fn(),
    readSettings: calls.readSettings,
}));

const READ_AT = new Date('2027-01-09T12:00:00.000Z');
const send = vi.fn<typeof fetch>();
const scope = createMedusaContainer();
scope.register(SYSTEM_MODULE, asValue({ changeSetting: calls.changeSetting }));

function answer(status: number, body: object = {}, headers = {}): Response {
    return Response.json(body, { headers, status });
}

function sent(call = 0): { body: unknown; method: string; url: URL } {
    const init = send.mock.calls[call]?.[1];
    return {
        body: init?.body ? sentBody(send, call) : null,
        method: init?.method ?? 'GET',
        url: new URL(sentAddress(send, call)),
    };
}

async function open() {
    const merchant = await openMerchant(scope);
    if (merchant === null) {
        throw new Error('Merchant Center is off');
    }
    return merchant;
}

async function insert() {
    const product = dishesFor(['12']).dishes.get('12')?.build();
    if (!product) {
        throw new Error('No product');
    }
    return insertProduct(scope, await open(), product, READ_AT);
}

beforeEach(() => {
    vi.resetAllMocks();
    const client = new OAuth2Client({
        transporterOptions: {
            fetchImplementation: send,
            retryConfig: { retry: 0 },
        },
    });
    client.setCredentials({
        access_token: 'access',
        expiry_date: Date.now() + 3_600_000,
    });
    calls.googleClient.mockResolvedValue(client);
    calls.readSettings.mockResolvedValue(MERCHANT_SETTINGS);
});

describe('the data source', () => {
    it('is not asked without an account', async () => {
        calls.readSettings.mockResolvedValue({
            ...MERCHANT_SETTINGS,
            merchantAccountId: '',
        });
        expect(await openMerchant(scope)).toBeNull();
        expect(calls.googleClient).not.toHaveBeenCalled();
    });

    it('is found by language and label on a later page', async () => {
        calls.readSettings.mockResolvedValue({
            ...MERCHANT_SETTINGS,
            merchantDataSource: '',
        });
        const source = (
            dataSourceId: string,
            feedLabel: string,
            input = 'API',
        ) => ({
            dataSourceId,
            input,
            primaryProductDataSource: { contentLanguage: 'nl', feedLabel },
        });
        send.mockResolvedValueOnce(
            answer(200, {
                dataSources: [source('3', 'BE'), source('4', 'NL', 'FILE')],
                nextPageToken: 'next',
            }),
        ).mockResolvedValueOnce(
            answer(200, { dataSources: [source('5', 'NL')] }),
        );
        expect((await open()).dataSource).toBe('5');
        expect(sent(1).url.searchParams.get('pageToken')).toBe('next');
        const [saved] = calls.changeSetting.mock.calls[0] ?? [];
        expect(saved?.change({ menuEnabled: true })).toEqual({
            menuEnabled: true,
            merchantDataSource: '5',
        });
    });

    it('is made when there is none', async () => {
        calls.readSettings.mockResolvedValue({
            ...MERCHANT_SETTINGS,
            merchantDataSource: '',
        });
        send.mockResolvedValueOnce(answer(200)).mockResolvedValueOnce(
            answer(200, { dataSourceId: '9' }),
        );
        expect((await open()).dataSource).toBe('9');
        expect(sent(1)).toMatchObject({
            body: {
                primaryProductDataSource: {
                    contentLanguage: 'nl',
                    feedLabel: 'NL',
                },
            },
            method: 'POST',
        });
    });
});

describe('sending a dish', () => {
    it('names the source and the moment at which it was read', async () => {
        send.mockResolvedValue(answer(200));
        expect(await insert()).toBe('taken');
        const { body, url } = sent();
        expect(url.pathname).toBe(
            '/products/v1/accounts/1/productInputs:insert',
        );
        expect(url.searchParams.get('dataSource')).toBe(
            'accounts/1/dataSources/7',
        );
        expect(body).toMatchObject({
            offerId: 'gla_12',
            versionNumber: String(READ_AT.getTime()),
        });
    });

    it('takes a newer entry at Google as done', async () => {
        send.mockResolvedValue(answer(409, { error: { status: 'ABORTED' } }));
        expect(await insert()).toBe('older');
    });

    it('waits as Google asks, and then tries again', async () => {
        send.mockResolvedValueOnce(
            answer(429, {}, { 'retry-after': '1' }),
        ).mockResolvedValueOnce(answer(200));
        const start = Date.now();
        expect(await insert()).toBe('taken');
        expect(Date.now() - start).toBeGreaterThanOrEqual(900);
        expect(send).toHaveBeenCalledTimes(2);
    });

    it('forgets a source that is gone, and says so', async () => {
        send.mockResolvedValue(answer(404));
        await expect(insert()).rejects.toMatchObject({ status: 404 });
        const [saved] = calls.changeSetting.mock.calls[0] ?? [];
        expect(saved?.change({})).toEqual({ merchantDataSource: '' });
    });
});

describe('removing a dish', () => {
    it.each([200, 404])('is done with the answer %i', async (status) => {
        send.mockResolvedValue(answer(status));
        await deleteProduct(await open(), 'gla_12');
        const { method, url } = sent();
        expect(method).toBe('DELETE');
        expect(url.pathname).toBe(
            '/products/v1/accounts/1/productInputs/nl~NL~gla_12',
        );
    });

    it('fails when Google refuses it', async () => {
        send.mockResolvedValue(answer(403));
        await expect(
            deleteProduct(await open(), 'gla_12'),
        ).rejects.toMatchObject({ status: 403 });
    });
});
