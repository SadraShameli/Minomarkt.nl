import { logger } from '@minomarkt/observability/logger';
import { Locale } from '@minomarkt/shared/values/locale';
import type * as NextServer from 'next/server';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SITE = 'https://shop.example.test';

vi.mock('~/environment', () => ({
    environment: {
        SITE_KEY: 'example-key',
        SITE_URL: 'http://127.0.0.1:3000',
    },
}));

const { later } = vi.hoisted(() => ({
    later: [] as (() => Promise<void>)[],
}));

vi.mock('next/server', async (load) => ({
    ...(await load<typeof NextServer>()),
    after: (task: () => Promise<void>) => {
        later.push(task);
    },
}));

const BOOK = {
    live: ['/', '/contact/', '/producten/'],
    redirects: [
        ['/about/', '/contact/'],
        ['/actie/', '/producten/'],
    ],
    removed: ['/voorbij/'],
    temporary: ['/actie/'],
    welcome: {
        address: '/hallo/',
        days: { cartDays: 3, cartDaysAccount: 9 },
    },
};

const ask = vi.fn<typeof fetch>();

interface Question {
    readonly cookie?: string;
    readonly locale?: Locale;
    readonly method?: string;
}

async function start(isFilled = true) {
    vi.resetModules();
    const { answerFor } = await import('~/features/addresses');
    const open = (
        path: string,
        { cookie, locale = Locale.Dutch, method = 'GET' }: Question = {},
    ) =>
        answerFor(
            new NextRequest(`${SITE}${path}`, {
                headers: cookie === undefined ? {} : { cookie },
                method,
            }),
            new Headers({ 'x-cleaned': 'yes' }),
            locale,
        );
    if (isFilled) {
        await open('/');
        await vi.advanceTimersByTimeAsync(0);
    }
    return open;
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', ask);
    vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    ask.mockReset();
    later.length = 0;
    ask.mockImplementation(() => Promise.resolve(Response.json(BOOK)));
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('the welcome page', () => {
    it('has its usual address until the list is there', async () => {
        await start(false);
        const { readWelcomePage } = await import('~/features/addresses');
        expect(readWelcomePage()).toEqual({
            address: '/welkom/',
            days: { cartDays: 2, cartDaysAccount: 7 },
        });
        await vi.advanceTimersByTimeAsync(0);
        expect(readWelcomePage()).toEqual(BOOK.welcome);
    });
});

describe('the first visitor after a start', () => {
    it.each([
        ['/about/', 308],
        ['/voorbij/', 410],
        ['/weg/', 404],
    ])('gets the right answer for %s', async (path, status) => {
        const open = await start(false);
        expect((await open(path))?.status).toBe(status);
    });

    it('sees a page that is there', async () => {
        const open = await start(false);
        expect(await open('/contact/')).toBeNull();
    });
});

describe('the answer before the page starts', () => {
    it.each([
        ['/about', '/contact/'],
        ['/About/?utm_source=mail', '/contact/?utm_source=mail'],
        ['/contact', '/contact/'],
    ])('sends %s on for good in one step', async (path, target) => {
        const open = await start();
        for (const method of ['GET', 'HEAD']) {
            const response = await open(path, { method });
            expect(response?.status).toBe(308);
            expect(response?.headers.get('cache-control')).toBe('no-cache');
            expect(response?.headers.get('location')).toBe(`${SITE}${target}`);
        }
    });

    it('sends a temporary address on without making it lasting', async () => {
        const open = await start();
        const response = await open('/actie/');
        expect(response?.status).toBe(307);
        expect(response?.headers.get('location')).toBe(`${SITE}/producten/`);
    });

    it('says that an address is gone for good, and keeps no note of it', async () => {
        const open = await start();
        const response = await open('/voorbij/');
        expect(response?.status).toBe(410);
        expect(response?.headers.get('x-middleware-rewrite')).toBe(
            `${SITE}/nl/~/`,
        );
        expect(later).toHaveLength(0);
    });

    it('lets a page go on', async () => {
        const open = await start();
        expect(await open('/contact/?utm_source=qr')).toBeNull();
    });

    it('shows the error page for an unknown address', async () => {
        const open = await start();
        const response = await open('/weg/?a=1');
        expect(response?.status).toBe(404);
        expect(response?.headers.get('x-middleware-rewrite')).toBe(
            `${SITE}/nl/~/`,
        );
        expect(response?.headers.get('x-middleware-override-headers')).toBe(
            'x-cleaned',
        );
    });

    it('keeps an unknown address after the answer, without its question', async () => {
        const open = await start();
        await open('/weg/?key=example');
        expect(ask).toHaveBeenCalledTimes(1);
        await later[0]?.();
        expect(ask).toHaveBeenLastCalledWith(
            new URL('http://127.0.0.1:3000/internal/addresses'),
            expect.objectContaining({
                body: JSON.stringify({ address: '/weg/' }),
                method: 'POST',
            }),
        );
    });

    it('knows a page that was made a second ago', async () => {
        const open = await start();
        ask.mockImplementation(() =>
            Promise.resolve(
                Response.json({ ...BOOK, live: [...BOOK.live, '/nieuw/'] }),
            ),
        );
        await vi.advanceTimersByTimeAsync(1000);
        expect(await open('/nieuw/')).toBeNull();
    });

    it('lets the owner see a preview of what is not live', async () => {
        const open = await start();
        expect(
            await open('/gerecht/concept/', {
                cookie: '__Host-mino_preview=example',
            }),
        ).toBeNull();
    });

    it.each([
        '/api/webhooks/mollie',
        '/api/print/connector/claim',
        '/api/mail-events',
        '/contact',
        '/about/',
    ])('never touches a POST to %s', async (path) => {
        const open = await start();
        expect(await open(path, { method: 'POST' })).toBeNull();
    });

    it.each([
        '/admin/collections/pages',
        '/internal/addresses',
        '/sitemap.xml',
        '/robots.txt',
        '/account/bestellingen',
        '/print/receipt-a4.css',
    ])('leaves %s alone', async (path) => {
        const open = await start();
        expect(await open(path)).toBeNull();
    });

    it('asks nothing for the address of the list itself', async () => {
        const open = await start(false);
        await open('/internal/addresses');
        expect(ask).not.toHaveBeenCalled();
    });

    it('lets everything through without a list', async () => {
        ask.mockRejectedValue(new Error('No answer'));
        const open = await start();
        expect(await open('/weg/')).toBeNull();
        expect(await open('/about/')).toBeNull();
    });

    it('asks with the key of the site', async () => {
        await start();
        const headers: unknown = expect.objectContaining({
            'x-site-key': 'example-key',
        });
        expect(ask).toHaveBeenCalledWith(
            new URL('http://127.0.0.1:3000/internal/addresses'),
            expect.objectContaining({ headers }),
        );
    });
});

describe('another language', () => {
    it('keeps its prefix at a redirect', async () => {
        const open = await start();
        const response = await open('/about/', { locale: Locale.Turkish });
        expect(response?.headers.get('location')).toBe(`${SITE}/tr/iletisim/`);
    });

    it('has its own page for what is not there', async () => {
        const open = await start();
        const response = await open('/weg/', { locale: Locale.Arabic });
        expect(response?.headers.get('x-middleware-rewrite')).toBe(
            `${SITE}/ar/~/`,
        );
    });
});
