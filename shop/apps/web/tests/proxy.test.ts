import { ShopMode } from '@minomarkt/shared/mode';
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { config, proxy } from '~/proxy';

const SITE = 'https://shop.example.test';

const { SITE_KEY } = vi.hoisted(() => ({
    SITE_KEY: 'invented-key-of-this-test-only-1',
}));

vi.mock('~/environment', () => ({ environment: { SITE_KEY } }));

interface Question {
    readonly key?: string;
    readonly method?: string;
    readonly protocol?: string;
}

function ask(
    path: string,
    { key, method = 'GET', protocol = 'https' }: Question = {},
) {
    const headers = new Headers({ 'x-forwarded-proto': protocol });
    if (key !== undefined) {
        headers.set('x-site-key', key);
    }
    return proxy(new NextRequest(`${SITE}${path}`, { headers, method }));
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
