import type { BrowserContext, Page, Request } from '@playwright/test';

import { readFile } from 'node:fs/promises';
import { z } from 'zod';

import { FILES, SITE } from '../server/run.ts';

export const Ga4Event = {
    AddToCart: 'add_to_cart',
    OrderPlaced: 'order_placed',
    PageView: 'page_view',
    Purchase: 'purchase',
} as const;

const GOOGLE =
    /^https:\/\/(?:[\w-]+\.)*(?:google|googleapis|google-analytics|googletagmanager|googleadservices|doubleclick)\.[a-z]+\//;
const CONTAINER = /\/gtm\.js/;
const COLLECT = 'https://region1.google-analytics.com/g/collect';
const MEASUREMENT = 'E2ETEST000';
const FIRST_CLIENT = 100_000_000;
const SESSION = '1766600000';

const hitSchema = z.object({
    client_id: z.string(),
    events: z.array(
        z.object({
            name: z.string(),
            params: z.object({
                currency: z.string(),
                items: z.array(
                    z.object({
                        item_id: z.string(),
                        item_name: z.string(),
                        price: z.number(),
                        quantity: z.number(),
                    }),
                ),
                payment_type: z.string(),
                transaction_id: z.string(),
                value: z.number(),
            }),
        }),
    ),
});

const recordSchema = z.object({
    body: z.unknown().optional(),
    kind: z.string(),
});

const consentSchema = z.object({
    ad_storage: z.string(),
    analytics_storage: z.string(),
});

type ServerEvent = z.infer<typeof hitSchema>['events'][number];
type Consent = z.infer<typeof consentSchema>;

interface TagSettings {
    collect: string;
    optOut: string;
}

function standInForGoogle({ collect, optOut }: TagSettings): void {
    const layer: unknown[] = (window.dataLayer ??= []);
    const send = (entry: unknown): void => {
        const event: unknown =
            typeof entry === 'object' && entry !== null
                ? Reflect.get(entry, 'event')
                : undefined;
        if (typeof event === 'string' && Reflect.get(window, optOut) !== true) {
            void fetch(`${collect}?en=${event}`, {
                method: 'POST',
                mode: 'no-cors',
            });
        }
    };
    const push = layer.push.bind(layer);
    layer.push = (...entries: unknown[]): number => {
        entries.forEach(send);

        return push(...entries);
    };
    send({ event: 'page_view' });
}

export class Google {
    public readonly requests: URL[] = [];

    private constructor(private readonly context: BrowserContext) {}

    public static async standIn(
        context: BrowserContext,
        visitor: number,
    ): Promise<Google> {
        const google = new Google(context);
        const settings = {
            collect: COLLECT,
            optOut: `ga-disable-G-${MEASUREMENT}`,
        };
        await context.addCookies([
            {
                name: '_ga',
                url: SITE.origin,
                value: `GA1.1.${FIRST_CLIENT + visitor}.${SESSION}`,
            },
            {
                name: `_ga_${MEASUREMENT}`,
                url: SITE.origin,
                value: `GS2.1.s${SESSION}$o1$g1`,
            },
        ]);
        await context.route(GOOGLE, async (route) => {
            google.note(route.request());
            await (CONTAINER.test(route.request().url())
                ? route.fulfill({
                      body: `(${standInForGoogle.toString()})(${JSON.stringify(settings)})`,
                      contentType: 'text/javascript',
                  })
                : route.fulfill({ status: 204 }));
        });

        return google;
    }

    public get isLoaded(): boolean {
        return this.requests.some(({ pathname }) => CONTAINER.test(pathname));
    }

    public sent(event: string): number {
        return this.requests.filter(
            ({ searchParams }) => searchParams.get('en') === event,
        ).length;
    }

    public get hits(): number {
        return this.requests.filter(({ pathname }) =>
            pathname.endsWith('/collect'),
        ).length;
    }

    public async knowsVisitor(): Promise<boolean> {
        const cookies = await this.context.cookies(SITE.origin);

        return cookies.some(({ name }) => name.startsWith('_ga'));
    }

    private note(request: Request): void {
        this.requests.push(new URL(request.url()));
    }
}

export async function consentOf(page: Page): Promise<Consent> {
    const given = await page.evaluate(() =>
        ((window.dataLayer ?? []) as unknown[])
            .map((entry) => Array.from(entry as ArrayLike<unknown>))
            .filter(([command]) => command === 'consent')
            .at(-1),
    );

    return consentSchema.parse(given?.[2]);
}

export async function sentByServer(number: string): Promise<ServerEvent[]> {
    const lines = (await readFile(FILES.server, 'utf8')).trim().split('\n');

    return lines
        .filter((line) => line !== '')
        .map((line) => recordSchema.parse(JSON.parse(line) as unknown))
        .flatMap(({ body }) => hitSchema.safeParse(body).data?.events ?? [])
        .filter(({ params }) => params.transaction_id === number);
}

export function named(
    events: readonly ServerEvent[],
    name: string,
): ServerEvent[] {
    return events.filter((event) => event.name === name);
}
