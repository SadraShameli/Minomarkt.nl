import { ShopMode } from '@minomarkt/shared/mode';
import {
    getRewrittenUrl,
    unstable_doesMiddlewareMatch,
} from 'next/experimental/testing/server';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { config, proxy } from '~/proxy';

const SITE = 'https://shop.example.test';

const { MEDUSA_URL, SITE_KEY } = vi.hoisted(() => ({
    MEDUSA_URL: 'http://medusa.example.test:9000',
    SITE_KEY: 'invented-key-of-this-test-only-1',
}));

vi.mock('~/environment', () => ({ environment: { MEDUSA_URL, SITE_KEY } }));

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
    ])('sends %s to %s for good', (path, target) => {
        const response = ask(path);
        expect(response.status).toBe(308);
        expect(response.headers.get('location')).toBe(`${SITE}${target}`);
    });

    it('sends HEAD on as well', () => {
        expect(ask('/menu', { method: 'HEAD' }).status).toBe(308);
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
        '/api/shop-check',
        '/menu-bestanden/kaart',
        '/print/receipt-a4.css',
        '/sitemap.xml',
        '/staff/start',
        '/wp-json/mino/v1/print/connector/claim',
    ])('leaves %s as it is', (path) => {
        const response = ask(path);
        expect(response.status).toBe(200);
        expect(response.headers.has('location')).toBe(false);
    });

    it.each(['/menu', '/wp-json/mollie/v1/webhook'])(
        'never sends a POST to %s on',
        (path) => {
            const response = ask(path, { method: 'POST' });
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
    ])('%s %s goes on to Medusa, signed', (method, path, target = path) => {
        const response = ask(path, { headers: FROM_OUTSIDE, method });
        expect(getRewrittenUrl(response)).toBe(`${MEDUSA_URL}${target}`);
        expect(response.status).toBe(200);
        expect(response.headers.has('location')).toBe(false);
        expect(passedOn(response, 'x-site-key')).toBe(SITE_KEY);
        expect(passedOn(response, 'x-visitor-ip')).toBe('192.0.2.9');
    });

    it('keeps the proof of the machine', () => {
        const response = ask('/api/mail-events', {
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
    ])('%s %s does not go to Medusa', (method, path) => {
        expect(getRewrittenUrl(ask(path, { method }))).toBeNull();
    });
});

describe('the two headers of the site itself', () => {
    it.each(['/', '/menu/', '/?s=pizza', '/api/requests/start'])(
        'never come in from outside at %s',
        (path) => {
            const response = ask(path, { headers: FROM_OUTSIDE });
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
    ])('for %s is %s', (path, target) => {
        const response = ask(path);
        expect(getRewrittenUrl(response)).toBe(`${SITE}${target}`);
        expect(response.headers.has('location')).toBe(false);
    });

    it('stops at once for a POST to an old stop link', () => {
        const path = '/?mino_review_optout=1&key=a';
        expect(getRewrittenUrl(ask(path, { method: 'POST' }))).toBe(
            `${SITE}/api/afmelden?mino_review_optout=1&key=a`,
        );
    });

    it.each([
        ['GET', '/'],
        ['GET', '/?utm_source=qr'],
        ['GET', '/menu/?s=pizza'],
        ['POST', '/?s=pizza'],
    ])('is the page itself for %s %s', (method, path) => {
        expect(getRewrittenUrl(ask(path, { method }))).toBeNull();
    });
});

describe('a private address', () => {
    it.each([
        '/afrekenen/order-received/1042/?key=a',
        '/account/link/',
        '/?mino_auth=a',
    ])('tells the next page nothing: %s', (path) => {
        expect(ask(path).headers.get('referrer-policy')).toBe('strict-origin');
    });

    it('leaves other pages alone', () => {
        expect(ask('/menu/').headers.has('referrer-policy')).toBe(false);
    });
});

describe('the internal addresses', () => {
    it.each([
        '/internal',
        '/internal/alive',
        '/%69nternal/alive',
        '/internal%2Falive',
    ])('gives 404 for %s without the key', (path) => {
        expect(ask(path).status).toBe(404);
        expect(ask(path, { key: '' }).status).toBe(404);
        expect(ask(path, { key: 'wrong' }).status).toBe(404);
        expect(ask(path, { key: `${SITE_KEY}x` }).status).toBe(404);
        expect(ask(path, { method: 'POST' }).status).toBe(404);
    });

    it('opens with the key', () => {
        expect(ask('/internal/alive', { key: SITE_KEY }).status).toBe(200);
    });

    it('refuses an address that cannot be read', () => {
        expect(ask('/%zz').status).toBe(400);
    });
});

describe('the headers', () => {
    it.each([ShopMode.Local, ShopMode.Test, undefined])(
        'keeps search engines out in the mode %s',
        (mode) => {
            vi.stubEnv('SHOP_MODE', mode);
            expect(ask('/').headers.get('x-robots-tag')).toBe('noindex');
            expect(ask('/menu').headers.get('x-robots-tag')).toBe('noindex');
        },
    );

    it('lets search engines in when the shop is live', () => {
        vi.stubEnv('SHOP_MODE', ShopMode.Live);
        expect(ask('/').headers.has('x-robots-tag')).toBe(false);
    });

    it.each([ShopMode.Test, ShopMode.Live])(
        'asks for https in the mode %s',
        (mode) => {
            vi.stubEnv('SHOP_MODE', mode);
            const { headers } = ask('/');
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
        (mode) => {
            vi.stubEnv('SHOP_MODE', mode);
            const { headers } = ask('/', { protocol: 'http' });
            expect(headers.has('strict-transport-security')).toBe(false);
            expect(headers.has('content-security-policy')).toBe(false);
        },
    );

    it('leaves other programs on this computer alone', () => {
        vi.stubEnv('SHOP_MODE', ShopMode.Local);
        const { headers } = ask('/');
        expect(headers.has('strict-transport-security')).toBe(false);
        expect(headers.has('content-security-policy')).toBe(false);
    });
});

describe('where the proxy runs', () => {
    it.each([
        ['/', true],
        ['/menu', true],
        ['/internal/alive', true],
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
