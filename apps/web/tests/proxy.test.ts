import { ShopMode } from '@minomarkt/shared/mode';
import { choiceCookie } from '@minomarkt/web/tests/cookies';
import {
    getRewrittenUrl,
    unstable_doesMiddlewareMatch,
} from 'next/experimental/testing/server';
import { NextRequest, NextResponse } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SITE_POLICY } from '~/lib/site-policy';
import { config, proxy } from '~/proxy';

const SITE = 'https://shop.example.test';

const {
    answerFor,
    insideAddress,
    localPathOf,
    MEDUSA_URL,
    readWelcomePage,
    SITE_KEY,
} = vi.hoisted(() => ({
    insideAddress:
        vi.fn<
            (
                path: string,
                search: string,
                isStaff: boolean,
            ) => { readonly path: string; readonly search: string }
        >(),
    localPathOf: vi.fn<(path: string, locale: string) => string>(),
    readWelcomePage: vi.fn(),
    answerFor:
        vi.fn<
            (
                request: Request,
                headers: Headers,
                locale: string,
            ) => Promise<Response | null>
        >(),
    MEDUSA_URL: 'http://medusa.example.test:9000',
    SITE_KEY: 'invented-key-of-this-test-only-1',
}));

vi.mock('~/environment', () => ({
    environment: {
        CMS_ADDRESS: 'https://cms.example.test',
        MEDUSA_URL,
        SITE_ADDRESS: 'https://shop.example.test',
        SITE_KEY,
    },
}));
vi.mock('~/features/addresses', () => ({
    insideAddress,
    answerFor,
    localPathOf,
    readWelcomePage,
}));

interface Question {
    readonly headers?: Readonly<Record<string, string>>;
    readonly key?: string;
    readonly method?: string;
    readonly protocol?: string;
}

function ask(
    path: string,
    { headers: given, key, method = 'GET', protocol = 'https' }: Question = {},
) {
    const headers = new Headers({ ...given, 'x-forwarded-proto': protocol });
    if (key !== undefined) {
        headers.set('x-site-key', key);
    }
    return proxy(new NextRequest(`${SITE}${path}`, { headers, method }));
}

function passedOn(response: Response, name: string): string | null {
    return response.headers.get(`x-middleware-request-${name}`);
}

function namesPassedOn(response: Response): readonly string[] {
    return (
        response.headers.get('x-middleware-override-headers')?.split(',') ?? []
    );
}

beforeEach(() => {
    answerFor.mockReset().mockResolvedValue(null);
    insideAddress
        .mockReset()
        .mockImplementation((path, search) => ({ path, search }));
    localPathOf.mockReset().mockImplementation((path) => path);
    readWelcomePage.mockReset().mockReturnValue({
        address: '/welkom/',
        days: { cartDays: 2, cartDaysAccount: 7 },
    });
    vi.stubEnv('SHOP_MODE', ShopMode.Test);
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('the slash at the end', () => {
    it.each([
        ['/menu', '/menu/'],
        ['/gerecht/pizza', '/gerecht/pizza/'],
        ['/menu?utm_source=qr', '/menu/?utm_source=qr'],
        ['/printen', '/printen/'],
        ['/account/link', '/account/link/'],
    ])('sends %s to %s for good', async (path, target) => {
        const response = await ask(path);
        expect(response.status).toBe(308);
        expect(response.headers.get('location')).toBe(`${SITE}${target}`);
    });

    it('sends HEAD on as well', async () => {
        expect((await ask('/menu', { method: 'HEAD' })).status).toBe(308);
    });

    it.each([
        '/',
        '/menu/',
        '/zoeken/?zoek=pizza',
        '/.well-known/change-password',
        '/_next/data',
        '/account/link/open',
        '/menu-bestanden/kaart',
        '/menu-scherm/fa/kaart',
        '/print/receipt-a4.css',
        '/sitemap.xml',
        '/staff/start',
        '/api/print/connector/claim',
    ])('leaves %s as it is', async (path) => {
        const response = await ask(path);
        expect(response.status).toBe(200);
        expect(response.headers.has('location')).toBe(false);
    });

    it.each(['/menu', '/monitoring', '/api/webhooks/mollie'])(
        'never sends a POST to %s on',
        async (path) => {
            const response = await ask(path, { method: 'POST' });
            expect(response.headers.has('location')).toBe(false);
        },
    );
});

const FROM_OUTSIDE = {
    'x-forwarded-for': '203.0.113.1, 192.0.2.9',
    'x-site-key': 'made-up',
    'x-visitor-ip': '198.51.100.1',
};

describe('an address for a machine', () => {
    it.each([
        ['POST', '/api/webhooks/mollie'],
        ['POST', '/api/print/connector/claim'],
        ['POST', '/api/print/connector/heartbeat'],
        ['POST', '/api/print/connector/begin'],
        ['POST', '/api/print/connector/result'],
        ['GET', '/print/receipt-thermal.css'],
        ['GET', '/print/receipt-a4.css'],
        ['POST', '/api/webhooks/telegram/kitchen'],
        ['POST', '/api/webhooks/brevo?token=invented'],
        ['POST', '/api/mail-events'],
    ])('%s %s goes to Medusa, signed', async (method, path) => {
        const response = await ask(path, { headers: FROM_OUTSIDE, method });
        expect(getRewrittenUrl(response)).toBe(
            `${MEDUSA_URL}${path.replace(/^\/api/, '')}`,
        );
        expect(response.status).toBe(200);
        expect(response.headers.has('location')).toBe(false);
        expect(passedOn(response, 'x-site-key')).toBe(SITE_KEY);
        expect(passedOn(response, 'x-visitor-ip')).toBe('192.0.2.9');
    });

    it('keeps the proof of the machine', async () => {
        const response = await ask('/api/mail-events', {
            headers: { 'x-lettermint-signature': 't=1,v1=invented' },
            method: 'POST',
        });
        expect(passedOn(response, 'x-lettermint-signature')).toBe(
            't=1,v1=invented',
        );
        expect(namesPassedOn(response)).not.toContain('x-visitor-ip');
    });

    it.each([
        ['GET', '/api/webhooks/mollie'],
        ['POST', '/print/receipt-a4.css'],
        ['GET', '/print/receipt-a5.css'],
        ['POST', '/api/print/connector/other'],
        ['POST', '/api/webhooks/telegram/a/b'],
        ['POST', '/api/webhooks/other'],
        ['POST', '/store/shop/cart'],
        ['POST', '/mail-events'],
        ['POST', '/webhooks/mollie'],
        ['POST', '/monitoring'],
    ])('%s %s does not go to Medusa', async (method, path) => {
        const page = getRewrittenUrl(await ask(path, { method }));
        expect(page ?? SITE).not.toContain(MEDUSA_URL);
    });
});

describe('the two headers of the site itself', () => {
    it.each(['/', '/menu/', '/zoeken/', '/api/requests/start'])(
        'never come in from outside at %s',
        async (path) => {
            const response = await ask(path, { headers: FROM_OUTSIDE });
            const names = namesPassedOn(response);
            expect(names).toContain('x-forwarded-for');
            expect(names).not.toContain('x-site-key');
            expect(names).not.toContain('x-visitor-ip');
        },
    );
});

describe('a page made for one visit', () => {
    const BROWSER = 'Mozilla/5.0 (example)';

    it.each([
        ['/en/account/', true],
        ['/en/cart/', true],
        ['/en/dish/pizza/', false],
        ['/menu/?kenmerk=pittig', true],
        ['/en/gerecht/pizza/', true],
        ['/', false],
        ['/en/menu/', false],
        ['/gerecht/pizza/', false],
    ])('is told to Next.js at %s: %s', async (path, isPerVisit) => {
        const response = await ask(path, {
            headers: { 'user-agent': BROWSER },
        });
        expect(passedOn(response, 'user-agent')).toBe(
            isPerVisit ? `${BROWSER} MinoPerVisit` : BROWSER,
        );
    });
});

describe('the page inside', () => {
    it.each([
        ['/menu/?kenmerk=pittig&gclid=a', '/nl/menu/'],
        ['/en/menu/?label=x', '/en/menu/'],
    ])('is shown from memory for %s', async (path, page) => {
        insideAddress.mockImplementation((asked) => ({
            path: asked,
            search: '',
        }));
        const response = await ask(path);
        expect(getRewrittenUrl(response)).toBe(`${SITE}${page}`);
        expect(response.headers.has('location')).toBe(false);
        expect(passedOn(response, 'user-agent') ?? '').not.toContain(
            'MinoPerVisit',
        );
    });

    it('may be another one than the visitor asked', async () => {
        insideAddress.mockReturnValue({
            path: '/~list/pagina%3D2/~order/producten/',
            search: '',
        });
        const response = await ask('/producten/?pagina=2');
        expect(getRewrittenUrl(response)).toBe(
            `${SITE}/nl/~list/pagina%3D2/~order/producten/`,
        );
    });

    it.each(['/~list/pagina%3D2/~order/producten/', '/en/~visit/besloten/'])(
        'cannot be asked from outside as %s',
        async (path) => {
            expect((await ask(path)).status).toBe(404);
        },
    );

    it('is not any other page', async () => {
        const response = await ask('/producten/?pagina=2');
        expect(getRewrittenUrl(response)).toBe(
            `${SITE}/nl/producten/?pagina=2`,
        );
        expect(passedOn(response, 'user-agent')).toContain('MinoPerVisit');
    });
});

describe('what the home address shows', () => {
    it('is the page of a link that stops messages', async () => {
        const response = await ask('/?mino_review_optout=1&key=a');
        expect(getRewrittenUrl(response)).toBe(
            `${SITE}/nl/afmelden/?mino_review_optout=1&key=a`,
        );
        expect(response.headers.has('location')).toBe(false);
    });

    it('stays that page when a person presses its button', async () => {
        const response = await ask('/?mino_review_optout=1&key=a', {
            headers: { origin: SITE },
            method: 'POST',
        });
        expect(getRewrittenUrl(response)).toBe(
            `${SITE}/nl/afmelden/?mino_review_optout=1&key=a`,
        );
    });

    it('stops at once for a POST to a link that stops messages', async () => {
        const path = '/?mino_review_optout=1&key=a';
        expect(getRewrittenUrl(await ask(path, { method: 'POST' }))).toBe(
            `${SITE}/api/afmelden?mino_review_optout=1&key=a`,
        );
    });

    it.each([
        ['GET', '/', '/nl'],
        ['GET', '/?utm_source=qr', '/nl?utm_source=qr'],
        ['POST', '/?utm_source=qr', '/nl?utm_source=qr'],
    ])('is the page itself for %s %s', async (method, path, page) => {
        expect(getRewrittenUrl(await ask(path, { method }))).toBe(
            `${SITE}${page}`,
        );
    });
});

describe('a private address', () => {
    it.each([
        '/afrekenen/bestelling-ontvangen/1042/?code=a',
        '/account/link/',
        '/account/link/open?inloggen=a',
    ])('tells the next page nothing: %s', async (path) => {
        const { headers } = await ask(path);
        expect(headers.get('referrer-policy')).toBe('strict-origin');
    });

    it('leaves other pages alone', async () => {
        const { headers } = await ask('/menu/');
        expect(headers.has('referrer-policy')).toBe(false);
    });
});

const NO_COOKIES =
    "script-src 'self' 'nonce-N' https://js.mollie.com https://*.googletagmanager.com https://*.clarity.ms; frame-src 'self' https://js.mollie.com https://*.googletagmanager.com; worker-src 'self' blob:; object-src 'none'; base-uri 'self'";
const ONLY_MOLLIE =
    "script-src 'self' 'nonce-N' https://js.mollie.com; frame-src 'self' https://js.mollie.com; worker-src 'self' blob:; object-src 'none'; base-uri 'self'";

async function askPolicy(path: string, cookie = '') {
    const response = await ask(path, {
        headers: { ...FROM_OUTSIDE, cookie, 'x-nonce': 'made-up' },
        protocol: 'http',
    });
    const policy = response.headers.get('content-security-policy');
    const nonce = /'nonce-([^']+)'/.exec(policy ?? '')?.[1] ?? '';
    return {
        nonce,
        policy: policy?.replace(`'nonce-${nonce}'`, "'nonce-N'") ?? null,
        response,
        whole: policy,
    };
}

describe('which scripts may run', () => {
    it('is written on the checkout and given to the page', async () => {
        const { nonce, policy, response, whole } =
            await askPolicy('/afrekenen/');
        expect(policy).toBe(NO_COOKIES);
        expect(nonce).toHaveLength(48);
        expect(passedOn(response, 'x-nonce')).toBe(nonce);
        expect(passedOn(response, 'content-security-policy')).toBe(whole);
        expect((await askPolicy('/afrekenen/')).nonce).not.toBe(nonce);
    });

    it.each([
        [[], ONLY_MOLLIE],
        [['statistics'] as const, NO_COOKIES],
    ])('follows the cookie choice %j', async (kinds, wanted) => {
        const { policy } = await askPolicy('/afrekenen/', choiceCookie(kinds));
        expect(policy).toBe(wanted);
    });

    it('lets ads in only after a yes to marketing', async () => {
        const withAds = await askPolicy(
            '/afrekenen/',
            choiceCookie(['marketing']),
        );
        expect(withAds.policy).toContain('https://www.googleadservices.com');
        expect(withAds.policy).toContain('https://td.doubleclick.net');
        expect(withAds.policy).not.toContain('clarity');
        expect(NO_COOKIES).not.toContain('doubleclick');
    });

    it.each(['/afrekenen/betalen/1042/', '/afrekenen/betalen/1042/?code=a'])(
        'measures nothing on the private pay page %s',
        async (path) => {
            const { policy } = await askPolicy(
                path,
                choiceCookie(['statistics', 'marketing']),
            );
            expect(policy).toBe(ONLY_MOLLIE);
        },
    );

    it.each([
        '/',
        '/menu/',
        '/gerecht/pizza/',
        '/account/',
        '/afrekenen/bestelling-ontvangen/1042/',
        '/en/menu/',
        '/unknown.php',
    ])('is the same for everybody at %s, so caching goes on', async (path) => {
        const { policy, response } = await askPolicy(
            path,
            choiceCookie(['statistics', 'marketing']),
        );
        expect(policy).toBe(SITE_POLICY);
        expect(policy).not.toContain('nonce');
        expect(namesPassedOn(response)).not.toContain('x-nonce');
        expect(namesPassedOn(response)).not.toContain(
            'content-security-policy',
        );
    });

    it.each(['/api/menu/dishes/pizza'])(
        'leaves %s to the shop',
        async (path) => {
            expect((await askPolicy(path)).policy).toBeNull();
        },
    );

    it('blocks code in an attribute and code of an unknown host', () => {
        expect(SITE_POLICY).toContain("script-src-attr 'none'");
        expect(SITE_POLICY).toContain("object-src 'none'");
        expect(SITE_POLICY).not.toMatch(/ https:(?: |;|$)/);
        expect(SITE_POLICY).not.toContain('mollie');
        expect(SITE_POLICY).toMatch(
            / https:\/\/static\.cloudflareinsights\.com[ ;]/,
        );
    });

    it('stands next to asking for https', async () => {
        const { headers } = await ask('/afrekenen/');
        expect(headers.get('content-security-policy')).toMatch(
            /^script-src .*; upgrade-insecure-requests$/,
        );
    });

    it('allows eval only while developing', async () => {
        vi.stubEnv('NODE_ENV', 'development');
        expect((await askPolicy('/afrekenen/')).policy).toContain(
            "'unsafe-eval'",
        );
    });
});

describe('the internal addresses', () => {
    it.each([
        '/internal',
        '/internal/refresh',
        '/%69nternal/refresh',
        '/internal%2Frefresh',
    ])('gives 404 for %s without the key', async (path) => {
        expect((await ask(path)).status).toBe(404);
        expect((await ask(path, { key: '' })).status).toBe(404);
        expect((await ask(path, { key: 'wrong' })).status).toBe(404);
        expect((await ask(path, { key: `${SITE_KEY}x` })).status).toBe(404);
        expect((await ask(path, { method: 'POST' })).status).toBe(404);
    });

    it('opens with the key', async () => {
        const { status } = await ask('/internal/refresh', { key: SITE_KEY });
        expect(status).toBe(200);
    });
});

describe('the headers', () => {
    it.each([ShopMode.Local, ShopMode.Test, undefined])(
        'keeps search engines out in the mode %s',
        async (mode) => {
            vi.stubEnv('SHOP_MODE', mode);
            for (const path of ['/', '/menu']) {
                const { headers } = await ask(path);
                expect(headers.get('x-robots-tag')).toBe('noindex');
            }
        },
    );

    it('lets search engines in when the shop is live', async () => {
        vi.stubEnv('SHOP_MODE', ShopMode.Live);
        expect((await ask('/')).headers.has('x-robots-tag')).toBe(false);
    });

    it.each([ShopMode.Test, ShopMode.Live])(
        'asks for https in the mode %s',
        async (mode) => {
            vi.stubEnv('SHOP_MODE', mode);
            const { headers } = await ask('/');
            expect(headers.get('content-security-policy')).toBe(
                `${SITE_POLICY}; upgrade-insecure-requests`,
            );
        },
    );

    it.each([ShopMode.Test, ShopMode.Live])(
        'does not ask the render service for https in the mode %s',
        async (mode) => {
            vi.stubEnv('SHOP_MODE', mode);
            const { headers } = await ask('/', { protocol: 'http' });
            expect(headers.get('content-security-policy')).toBe(SITE_POLICY);
        },
    );

    it('leaves other programs on this computer alone', async () => {
        vi.stubEnv('SHOP_MODE', ShopMode.Local);
        const { headers } = await ask('/');
        expect(headers.get('content-security-policy')).toBe(SITE_POLICY);
    });
});

describe('an address that is written another way', () => {
    it('is asked for before the slash, without the own headers', async () => {
        answerFor.mockResolvedValue(
            NextResponse.redirect(`${SITE}/contact/`, 308),
        );
        const response = await ask('/contact', { headers: FROM_OUTSIDE });
        expect(response.headers.get('location')).toBe(`${SITE}/contact/`);
        expect(response.headers.get('x-robots-tag')).toBe('noindex');
        const headers = answerFor.mock.calls[0]?.[1];
        expect(headers?.has('x-forwarded-for')).toBe(true);
        expect(headers?.has('x-site-key')).toBe(false);
        expect(headers?.has('x-visitor-ip')).toBe(false);
    });

    it.each([
        ['POST', '/api/webhooks/mollie'],
        ['GET', '/?mino_review_optout=1&key=a'],
        ['GET', '/internal/refresh'],
    ])('is never asked for at %s %s', async (method, path) => {
        await ask(path, { method });
        expect(answerFor).not.toHaveBeenCalled();
    });
});

describe('a visit to the welcome page', () => {
    const PAGE = { accept: 'text/html,*/*;q=0.8' };

    it('is remembered with the answer itself, each time anew', async () => {
        const [first, second] = await Promise.all([
            ask('/welkom/?utm_source=qr', { headers: PAGE }),
            ask('/welkom/', { headers: PAGE }),
        ]);
        const visit = first.cookies.get('__Host-mino_welcome');
        expect(visit).toMatchObject({
            maxAge: 172_800,
            path: '/',
            sameSite: 'lax',
            secure: true,
        });
        expect(visit?.value).not.toBe(
            second.cookies.get('__Host-mino_welcome')?.value,
        );
        expect(first.headers.has('cache-control')).toBe(false);
    });

    it.each([
        ['another page', '/menu/', PAGE],
        ['a part that Next.js loads', '/welkom/', { accept: '*/*' }],
        [
            'a page loaded ahead',
            '/welkom/',
            { ...PAGE, 'sec-purpose': 'prefetch;prerender' },
        ],
        ['an older prefetch', '/welkom/', { ...PAGE, purpose: 'prefetch' }],
        [
            'a robot',
            '/welkom/',
            { ...PAGE, 'user-agent': 'Googlebot/2.1 (example)' },
        ],
    ])('is not %s', async (_, path, headers) => {
        const response = await ask(path, { headers });
        expect(response.cookies.has('__Host-mino_welcome')).toBe(false);
    });

    it('is kept as long as a cart of an account', async () => {
        const { cookies } = await ask('/welkom/', {
            headers: { ...PAGE, cookie: 'mino_signed_in=1' },
        });
        expect(cookies.get('__Host-mino_welcome')?.maxAge).toBe(604_800);
    });

    it('is not remembered when the page moved or the offer is off', async () => {
        answerFor.mockResolvedValueOnce(
            NextResponse.redirect(`${SITE}/actie/`, 308),
        );
        const moved = await ask('/welkom/', { headers: PAGE });
        readWelcomePage.mockReturnValue(null);
        const off = await ask('/welkom/', { headers: PAGE });
        for (const { cookies } of [moved, off]) {
            expect(cookies.has('__Host-mino_welcome')).toBe(false);
        }
    });
});

describe('where the proxy runs', () => {
    it.each([
        ['/', true],
        ['/menu', true],
        ['/internal/refresh', true],
        ['/api/mail-events', true],
        ['/api/mediax', true],
        ['/api/media', false],
        ['/api/media/file/photo.avif', false],
        ['/_next/static/chunk.js', false],
        ['/_next/image', false],
        ['/monitoring', false],
        ['/monitoring/x', true],
        ['/monitorings', true],
    ])('answers for %s: %s', (url, runs) => {
        expect(unstable_doesMiddlewareMatch({ config, url })).toBe(runs);
    });
});

const PAGE = { accept: 'text/html,*/*;q=0.8' };

function askPage(
    path: string,
    {
        accepted,
        cookie,
    }: { accepted?: string | undefined; cookie?: string | undefined } = {},
) {
    return ask(path, {
        headers: {
            ...PAGE,
            ...(accepted !== undefined && { 'accept-language': accepted }),
            ...(cookie !== undefined && { cookie }),
        },
    });
}

describe('the language in an address', () => {
    it.each([
        ['/', 'nl', '/nl'],
        ['/menu/', 'nl', '/nl/menu/'],
        ['/en', 'en', '/en'],
        ['/en/menu/?a=1', 'en', '/en/menu/?a=1'],
        ['/ar/search/?zoek=kip', 'ar', '/ar/zoeken/?zoek=kip'],
        ['/uk/checkout/', 'uk', '/uk/afrekenen/'],
        ['/pl/danie/kapsalon/', 'pl', '/pl/gerecht/kapsalon/'],
        ['/de/konto/adresse/', 'de', '/de/account/adres/'],
    ])('of %s is %s and shows %s', async (path, locale, page) => {
        const response = await ask(path);
        expect(response.headers.has('location')).toBe(false);
        expect(passedOn(response, 'x-next-intl-locale')).toBe(locale);
        expect(getRewrittenUrl(response)).toBe(`${SITE}${page}`);
    });

    it('never comes in from outside with a page', async () => {
        const response = await ask('/menu/', {
            headers: { 'x-next-intl-locale': 'tr' },
        });
        expect(passedOn(response, 'x-next-intl-locale')).toBe('nl');
    });

    it.each([
        ['tr', 'tr'],
        ['fr', 'nl'],
    ])('is asked by a part of a page: %s', async (asked, locale) => {
        const response = await ask('/api/menu/dishes/kapsalon', {
            headers: { 'x-next-intl-locale': asked },
        });
        expect(passedOn(response, 'x-next-intl-locale')).toBe(locale);
        expect(getRewrittenUrl(response)).toBeNull();
    });

    it.each([
        ['/en/', '/en'],
        ['/en/menu', '/en/menu/'],
        ['/EN/menu/', '/en/menu/'],
        ['/tr/yemek/kapsalon?a=1', '/tr/yemek/kapsalon/?a=1'],
        ['/PL/koszyk', '/pl/koszyk/'],
        ['/en/Dish/kapsalon/', '/en/dish/kapsalon/'],
        ['/pl/Koszyk', '/pl/koszyk/'],
        ['/tr/HESAP/SIPARISLERIM/?a=B', '/tr/hesap/siparislerim/?a=B'],
        ['/Winkelmandje/', '/winkelmandje/'],
    ])('is written in one way: %s', async (path, target) => {
        const response = await ask(path);
        expect(response.status).toBe(308);
        expect(response.headers.get('location')).toBe(`${SITE}${target}`);
    });

    it.each([
        ['/pl/cart/', 'pl'],
        ['/pl/Cart/', 'pl'],
        ['/pl/warenkorb', 'pl'],
        ['/pl/gerecht/kapsalon/', 'pl'],
        ['/de/dish/kapsalon/', 'de'],
        ['/fa/producten/', 'fa'],
        ['/nl/koszyk/', 'nl'],
        ['/pl/afrekenen/betalen/1042/?code=a', 'pl'],
    ])('is the only one, so %s is not there', async (path, locale) => {
        for (const method of ['GET', 'POST']) {
            const response = await ask(path, { method });
            expect(response.status).toBe(404);
            expect(response.headers.has('location')).toBe(false);
            expect(passedOn(response, 'x-next-intl-locale')).toBe(locale);
            expect(new URL(getRewrittenUrl(response) ?? SITE).pathname).toBe(
                `/${locale}/~missing/`,
            );
        }
        expect(answerFor).not.toHaveBeenCalled();
    });

    it.each([
        ['/%zz', 'nl'],
        ['/gerecht/kapsalon-%C3', 'nl'],
        ['/internal/%zz', 'nl'],
        ['/api/webhooks/telegram/%zz', 'nl'],
        ['/en/%E0%A4%A', 'en'],
        ['/pl/danie/kapsalon%', 'pl'],
    ])('decides which missing page a cut-off %s gets', async (path, locale) => {
        for (const method of ['GET', 'POST']) {
            const response = await ask(path, { method });
            expect(response.status).toBe(404);
            expect(response.headers.has('location')).toBe(false);
            expect(passedOn(response, 'x-next-intl-locale')).toBe(locale);
            expect(getRewrittenUrl(response)).toBe(
                `${SITE}/${locale}/~missing/`,
            );
        }
        expect(answerFor).not.toHaveBeenCalled();
    });

    it.each([
        ['/afrekenen/betalen/1042/?code=a', '/nl'],
        ['/pl/kasa/zaplac/1042/?code=a', '/pl'],
    ])('loses no POST to %s', async (path, prefix) => {
        const response = await ask(path, { method: 'POST' });
        expect(response.headers.has('location')).toBe(false);
        expect(getRewrittenUrl(response)).toBe(
            `${SITE}${prefix}/afrekenen/betalen/1042/?code=a`,
        );
    });

    it.each([
        '/en/admin',
        '/en/api/requests/start',
        '/en/internal/refresh',
        '/en/staff/start',
        '/en/robots.txt',
        '/nl/feed/',
    ])('is not for %s', async (path) => {
        const response = await ask(path, { key: SITE_KEY });
        expect(response.status).toBe(404);
        expect(getRewrittenUrl(response)).toMatch(/\/(?:en|nl)\/~missing\/$/);
    });

    it.each([
        '/staff/cart/',
        '/print/afrekenen/',
        '/mail/',
        '/mail/other.png',
        '/api/',
        '/feed/cart/',
        '/voorbeeld/cart/',
        '/voorbeeld/pages/7/',
        '/.well-known/other',
        '/menu-scherm/kaart',
        '/menu-scherm/kaart/cart/',
    ])('is no way into the site at %s', async (path) => {
        const response = await ask(path);
        expect(response.status).toBe(404);
        expect(getRewrittenUrl(response)).toBe(`${SITE}/nl/~missing/`);
    });

    it.each(['/favicon.ico', '/foo.php', '/en/foo.php'])(
        'stands before a file that is not there: %s',
        async (path) => {
            const page = getRewrittenUrl(await ask(path));
            expect(page).toMatch(/\/(?:en|nl)\/(?:favicon\.ico|foo\.php)$/);
        },
    );

    it.each([
        '/voorbeeld/',
        '/mail/gabarito-latin-ext.woff2',
        '/mail/gabarito-latin.woff2',
        '/mail/logo.png',
        '/robots.txt',
        '/llms.txt',
        '/manifest.webmanifest',
        '/feed/',
        '/staff/callback',
    ])('is left out at %s', async (path) => {
        const response = await ask(path);
        expect(response.status).toBe(200);
        expect(getRewrittenUrl(response)).toBeNull();
    });

    it('is taken off before the address book is asked', async () => {
        await ask('/pl/kontakt/');
        const [request, , locale] = answerFor.mock.calls[0] ?? [];
        expect(request?.url).toBe(`${SITE}/contact/`);
        expect(locale).toBe('pl');
    });

    it('keeps the rules for scripts and private pages', async () => {
        const checkout = await askPolicy('/en/checkout/');
        expect(checkout.policy).toBe(NO_COOKIES);
        const pay = await askPolicy('/ar/checkout/pay/1042/');
        expect(pay.policy).toBe(ONLY_MOLLIE);
        const order = await ask('/uk/checkout/order-received/1042/?code=a');
        expect(order.headers.get('referrer-policy')).toBe('strict-origin');
    });
});

describe('the language a visitor gets', () => {
    it.each([
        ['tr-TR,tr;q=0.9,en;q=0.8', 'mino_language=en', '/en/menu/'],
        ['nl-NL', 'mino_language=uk', '/uk/menu/'],
    ])('for %s and %s is %s', async (accepted, cookie, target) => {
        const response = await askPage('/menu/?a=1', { accepted, cookie });
        expect(response.status).toBe(307);
        expect(response.headers.get('location')).toBe(`${SITE}${target}?a=1`);
        expect(response.cookies.has('mino_language')).toBe(false);
    });

    it.each([
        ['nl-BE,en;q=0.5', undefined],
        ['tr-TR,tr;q=0.9,en;q=0.8', undefined],
        ['en', 'mino_language=nl'],
        [undefined, 'mino_language=xx'],
    ])('stays Dutch for %s and %s', async (accepted, cookie) => {
        const response = await askPage('/menu/', { accepted, cookie });
        expect(response.headers.has('location')).toBe(false);
    });

    it.each([
        ['a robot', { ...PAGE, 'user-agent': 'Googlebot/2.1 (example)' }],
        ['a part of a page', { accept: '*/*' }],
        ['a page loaded ahead', { ...PAGE, 'sec-purpose': 'prefetch' }],
    ])('is never chosen for %s', async (_, headers) => {
        const response = await ask('/menu/', {
            headers: { ...headers, cookie: 'mino_language=en' },
        });
        expect(response.headers.has('location')).toBe(false);
    });

    it.each([
        '/account/link/open?inloggen=a',
        '/afrekenen/bestelling-ontvangen/1042/?code=a',
    ])('is that of the mail at %s', async (path) => {
        const response = await askPage(path, { cookie: 'mino_language=en' });
        expect(response.headers.has('location')).toBe(false);
        expect(passedOn(response, 'x-next-intl-locale')).toBe('nl');
    });

    it('gets the words of its own at once', async () => {
        localPathOf.mockReturnValue('/gerecht/salatka/');
        const response = await askPage('/gerecht/kipsalade/', {
            cookie: 'mino_language=pl',
        });
        expect(localPathOf).toHaveBeenCalledWith('/gerecht/kipsalade/', 'pl');
        expect(response.headers.get('location')).toBe(
            `${SITE}/pl/danie/salatka/`,
        );
    });

    it('is never chosen for a word of another language', async () => {
        const response = await askPage('/koszyk/', {
            cookie: 'mino_language=pl',
        });
        expect(response.headers.has('location')).toBe(false);
        expect(answerFor).toHaveBeenCalledOnce();
    });

    it('never moves an action', async () => {
        const response = await ask('/menu/', {
            headers: { ...PAGE, cookie: 'mino_language=en' },
            method: 'POST',
        });
        expect(response.headers.has('location')).toBe(false);
    });

    it('goes back to Dutch and stays there', async () => {
        const response = await askPage('/nl/menu/?a=1', {
            cookie: 'mino_language=en',
        });
        expect(response.status).toBe(307);
        expect(response.headers.get('location')).toBe(`${SITE}/menu/?a=1`);
        expect(response.cookies.get('mino_language')).toMatchObject({
            maxAge: 31_536_000,
            path: '/',
            sameSite: 'lax',
            secure: true,
            value: 'nl',
        });
    });

    it.each([
        ['nl', undefined, 'tr'],
        ['tr', undefined, 'tr'],
        ['nl', 'mino_language=tr', undefined],
        ['tr', 'mino_language=en', 'tr'],
    ])('is kept only when needed: %s, %s', async (accepted, cookie, kept) => {
        const response = await askPage('/tr/menu/', { accepted, cookie });
        expect(response.cookies.get('mino_language')?.value).toBe(kept);
    });
});

describe('the host of the page editor', () => {
    const EDITOR = 'https://cms.example.test';

    function askEditor(path: string, init: Question = {}) {
        return proxy(
            new NextRequest(`${EDITOR}${path}`, {
                headers: {
                    host: 'cms.example.test',
                    'x-forwarded-proto': 'https',
                    ...init.headers,
                },
                method: init.method ?? 'GET',
            }),
        );
    }

    it.each([
        ['/', '/admin'],
        ['/collections/pages', '/admin/collections/pages'],
        ['/globals/footer?locale=en', '/admin/globals/footer?locale=en'],
        ['/menu/', '/admin/menu/'],
        ['/sitemap.xml', '/admin/sitemap.xml'],
        ['/print/receipt-a4.css', '/admin/print/receipt-a4.css'],
        ['/%2e%2e/menu/', '/admin/menu/'],
    ])('shows %s from the folder of Payload', async (path, inside) => {
        const response = await askEditor(path);
        expect(getRewrittenUrl(response)).toBe(`${EDITOR}${inside}`);
        expect(response.headers.has('location')).toBe(false);
        expect(response.headers.get('critical-ch')).toContain('Color-Scheme');
        expect(response.headers.get('x-robots-tag')).toBe('noindex');
        expect(answerFor).not.toHaveBeenCalled();
    });

    it.each([
        '/staff/start',
        '/staff/callback?code=a&state=b',
        '/voorbeeld/nl/pages/1/',
        '/api/pages',
        '/api/users/me',
    ])('passes %s as asked', async (path) => {
        const response = await askEditor(path);
        expect(response.status).toBe(200);
        expect(getRewrittenUrl(response)).toBeNull();
    });

    it.each([
        ['GET', '/api/cart'],
        ['GET', '/api/menu/now'],
        ['POST', '/api/webhooks/mollie'],
        ['POST', '/api/print/connector/claim'],
        ['POST', '/api/mail-events'],
    ])('has no %s %s of the shop', async (method, path) => {
        const response = await askEditor(path, { method });
        expect(response.status).toBe(404);
        expect(getRewrittenUrl(response)).toBeNull();
    });

    it('lets no search engine in', async () => {
        const response = await askEditor('/robots.txt');
        await expect(response.text()).resolves.toContain('Disallow: /');
    });

    it('drops the headers that only the shop may set', async () => {
        const response = await askEditor('/', {
            headers: { 'x-site-key': SITE_KEY, 'x-visitor-ip': '192.0.2.1' },
        });
        expect(namesPassedOn(response)).not.toContain('x-site-key');
        expect(namesPassedOn(response)).not.toContain('x-visitor-ip');
    });

    it('is not named by X-Forwarded-Host', async () => {
        const response = await ask('/admin/', {
            headers: { 'x-forwarded-host': 'cms.example.test' },
        });
        expect(response.status).toBe(404);
    });
});

describe('the shop without the page editor', () => {
    it.each([
        '/admin',
        '/admin/',
        '/admin/collections/pages',
        '/%61dmin',
        '/voorbeeld/nl/pages/1/',
    ])('has nothing at %s', async (path) => {
        const response = await ask(path);
        expect(response.status).toBe(404);
        expect(response.headers.has('location')).toBe(false);
    });
});
