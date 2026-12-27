import { Locale } from '@minomarkt/shared/values/locale';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SITE = 'https://shop.example.test';

vi.mock('@minomarkt/observability/logger', async (load) => ({
    ...(await load<object>()),
    captureRepeated: vi.fn(),
}));
vi.mock('~/environment', () => ({
    environment: {
        SITE_KEY: 'example-key',
        SITE_URL: 'http://127.0.0.1:3000',
    },
}));

const BOOK = {
    live: ['/', '/contact/', '/producten/'],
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
    ask.mockReset();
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
        ['/contact', 308],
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
        ['/Contact/?utm_source=mail', '/contact/?utm_source=mail'],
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

    it('lets a page go on', async () => {
        const open = await start();
        expect(await open('/contact/?utm_source=qr')).toBeNull();
    });

    it('shows the error page for an unknown address', async () => {
        const open = await start();
        const response = await open('/weg/?a=1');
        expect(response?.status).toBe(404);
        expect(response?.headers.get('x-middleware-rewrite')).toBe(
            `${SITE}/nl/~missing/`,
        );
        expect(
            response?.headers.get('x-middleware-request-user-agent'),
        ).toBe('MinoPerVisit');
        expect(response?.headers.get('x-middleware-override-headers')).toBe(
            'user-agent,x-cleaned',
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
        expect(await open('/contact')).toBeNull();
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
        const response = await open('/contact', { locale: Locale.Turkish });
        expect(response?.headers.get('location')).toBe(`${SITE}/tr/iletisim/`);
    });

    it('has its own page for what is not there', async () => {
        const open = await start();
        const response = await open('/weg/', { locale: Locale.Arabic });
        expect(response?.headers.get('x-middleware-rewrite')).toBe(
            `${SITE}/ar/~missing/`,
        );
    });
});
