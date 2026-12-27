import { ShopMode } from '@minomarkt/shared/mode';
import {
    getRewrittenUrl,
    unstable_doesMiddlewareMatch,
} from 'next/experimental/testing/server';
import { NextRequest, NextResponse } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { config, proxy } from '~/proxy';

const SITE = 'https://shop.example.test';

const { answerFor, MEDUSA_URL, readWelcomePage, SITE_KEY } = vi.hoisted(() => ({
    readWelcomePage: vi.fn(),
    answerFor:
        vi.fn<
            (request: Request, headers: Headers) => Promise<Response | null>
        >(),
    MEDUSA_URL: 'http://medusa.example.test:9000',
    SITE_KEY: 'invented-key-of-this-test-only-1',
}));

vi.mock('~/environment', () => ({ environment: { MEDUSA_URL, SITE_KEY } }));
vi.mock('~/features/addresses', () => ({ answerFor, readWelcomePage }));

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
        ['/product/pizza', '/product/pizza/'],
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
        '/?s=pizza',
        '/.well-known/change-password',
        '/_next/data',
        '/account/link/open',
        '/admin',
        '/admin/collections/pages',
        '/menu-bestanden/kaart',
        '/menu-scherm/kaart',
        '/print/receipt-a4.css',
        '/sitemap.xml',
        '/staff/start',
        '/wp-json/mino/v1/print/connector/claim',
    ])('leaves %s as it is', async (path) => {
        const response = await ask(path);
        expect(response.status).toBe(200);
        expect(response.headers.has('location')).toBe(false);
    });

    it.each(['/menu', '/monitoring', '/wp-json/mollie/v1/webhook'])(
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
        ['POST', '/wp-json/mollie/v1/webhook'],
        ['POST', '/wp-json/mino/v1/print/connector/claim'],
        ['POST', '/wp-json/mino/v1/print/connector/heartbeat'],
        ['POST', '/wp-json/mino/v1/print/connector/begin'],
        ['POST', '/wp-json/mino/v1/print/connector/result'],
        ['GET', '/print/receipt-thermal.css'],
        ['GET', '/print/receipt-a4.css'],
        ['POST', '/wp-json/mino/v1/telegram/webhook/kitchen'],
        ['POST', '/wp-json/mino/v1/newsletter/brevo?token=invented'],
        ['POST', '/api/mail-events', '/mail-events'],
    ])('%s %s goes to Medusa, signed', async (method, path, target = path) => {
        const response = await ask(path, { headers: FROM_OUTSIDE, method });
        expect(getRewrittenUrl(response)).toBe(`${MEDUSA_URL}${target}`);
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
        ['GET', '/wp-json/mollie/v1/webhook'],
        ['POST', '/print/receipt-a4.css'],
        ['GET', '/print/receipt-a5.css'],
        ['POST', '/wp-json/mino/v1/print/connector/other'],
        ['POST', '/wp-json/mino/v1/telegram/webhook/a/b'],
        ['POST', '/wp-json/wp/v2/users'],
        ['POST', '/store/shop/cart'],
        ['POST', '/mail-events'],
        ['POST', '/monitoring'],
    ])('%s %s does not go to Medusa', async (method, path) => {
        expect(getRewrittenUrl(await ask(path, { method }))).toBeNull();
    });
});

describe('the two headers of the site itself', () => {
    it.each(['/', '/menu/', '/?s=pizza', '/api/requests/start'])(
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

describe('what the home address shows', () => {
    it.each([
        ['/?s=pizza&_paged=2', '/zoeken/?s=pizza&_paged=2'],
        ['/?s=', '/zoeken/?s='],
        ['/?mino_nieuwsbrief=a', '/nieuwsbrief/bevestigd/?mino_nieuwsbrief=a'],
        ['/?mino_auth=a', '/account/link/open?mino_auth=a'],
        ['/?mino_email_link=a', '/account/link/open?mino_email_link=a'],
        ['/?mino_email_undo=a', '/account/link/open?mino_email_undo=a'],
        [
            '/?mino_review_optout=1&key=a',
            '/afmelden/?mino_review_optout=1&key=a',
        ],
    ])('for %s is %s', async (path, target) => {
        const response = await ask(path);
        expect(getRewrittenUrl(response)).toBe(`${SITE}${target}`);
        expect(response.headers.has('location')).toBe(false);
    });

    it('stops at once for a POST to an old stop link', async () => {
        const path = '/?mino_review_optout=1&key=a';
        expect(getRewrittenUrl(await ask(path, { method: 'POST' }))).toBe(
            `${SITE}/api/afmelden?mino_review_optout=1&key=a`,
        );
    });

    it.each([
        ['GET', '/'],
        ['GET', '/?utm_source=qr'],
        ['GET', '/menu/?s=pizza'],
        ['POST', '/?s=pizza'],
    ])('is the page itself for %s %s', async (method, path) => {
        expect(getRewrittenUrl(await ask(path, { method }))).toBeNull();
    });
});

describe('a private address', () => {
    it.each([
        '/afrekenen/order-received/1042/?key=a',
        '/account/link/',
        '/?mino_auth=a',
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
        ['1', ONLY_MOLLIE],
        ['1.statistics', NO_COOKIES],
    ])('follows the cookie choice %s', async (choice, wanted) => {
        const { policy } = await askPolicy(
            '/afrekenen/',
            `mino_consent=${choice}`,
        );
        expect(policy).toBe(wanted);
    });

    it('lets ads in only after a yes to marketing', async () => {
        const withAds = await askPolicy(
            '/afrekenen/',
            'mino_consent=1.marketing',
        );
        expect(withAds.policy).toContain('https://www.googleadservices.com');
        expect(withAds.policy).toContain('https://td.doubleclick.net');
        expect(withAds.policy).not.toContain('clarity');
        expect(NO_COOKIES).not.toContain('doubleclick');
    });

    it.each(['/afrekenen/order-pay/1042/', '/afrekenen/order-pay/1042/?key=a'])(
        'measures nothing on the private pay page %s',
        async (path) => {
            const { policy } = await askPolicy(
                path,
                'mino_consent=1.statistics.marketing',
            );
            expect(policy).toBe(ONLY_MOLLIE);
        },
    );

    it.each([
        '/',
        '/menu/',
        '/product/pizza/',
        '/account/',
        '/afrekenen/order-received/1042/',
        '/admin',
    ])('stays free of a nonce at %s, so caching goes on', async (path) => {
        const { policy, response } = await askPolicy(path);
        expect(policy).toBeNull();
        expect(namesPassedOn(response)).not.toContain('x-nonce');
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

    it('refuses an address that cannot be read', async () => {
        expect((await ask('/%zz')).status).toBe(400);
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
            expect(headers.get('strict-transport-security')).toBe(
                'max-age=15811200',
            );
            expect(headers.get('content-security-policy')).toBe(
                'upgrade-insecure-requests',
            );
        },
    );

    it.each([ShopMode.Test, ShopMode.Live])(
        'does not ask the render service for https in the mode %s',
        async (mode) => {
            vi.stubEnv('SHOP_MODE', mode);
            const { headers } = await ask('/', { protocol: 'http' });
            expect(headers.has('strict-transport-security')).toBe(false);
            expect(headers.has('content-security-policy')).toBe(false);
        },
    );

    it('leaves other programs on this computer alone', async () => {
        vi.stubEnv('SHOP_MODE', ShopMode.Local);
        const { headers } = await ask('/');
        expect(headers.has('strict-transport-security')).toBe(false);
        expect(headers.has('content-security-policy')).toBe(false);
    });
});

describe('an old or unknown address', () => {
    it('is asked for before the slash, without the own headers', async () => {
        answerFor.mockResolvedValue(
            NextResponse.redirect(`${SITE}/contact/`, 308),
        );
        const response = await ask('/about', { headers: FROM_OUTSIDE });
        expect(response.headers.get('location')).toBe(`${SITE}/contact/`);
        expect(response.headers.get('x-robots-tag')).toBe('noindex');
        const headers = answerFor.mock.calls[0]?.[1];
        expect(headers?.has('x-forwarded-for')).toBe(true);
        expect(headers?.has('x-site-key')).toBe(false);
        expect(headers?.has('x-visitor-ip')).toBe(false);
    });

    it.each([
        ['POST', '/wp-json/mollie/v1/webhook'],
        ['GET', '/?s=pizza'],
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
    ])('answers for %s: %s', (url, runs) => {
        expect(unstable_doesMiddlewareMatch({ config, url })).toBe(runs);
    });
});
