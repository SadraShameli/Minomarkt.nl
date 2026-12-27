import { afterEach, describe, expect, it, vi } from 'vitest';

import robots from '~/app/robots';

const { SITE } = vi.hoisted(() => ({ SITE: 'https://shop.example.test' }));

vi.mock('next/server', () => ({ connection: () => Promise.resolve() }));
vi.mock('~/environment', () => ({ environment: { SITE_ADDRESS: SITE } }));

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('the robots file', () => {
    it('closes the private addresses and names the sitemap', async () => {
        vi.stubEnv('SHOP_MODE', 'live');
        expect(await robots()).toEqual({
            rules: {
                allow: '/api/media/file/',
                disallow: [
                    '/cart/',
                    '/afrekenen/',
                    '/account/',
                    '/en/cart/',
                    '/en/afrekenen/',
                    '/en/account/',
                    '/de/cart/',
                    '/de/afrekenen/',
                    '/de/account/',
                    '/tr/cart/',
                    '/tr/afrekenen/',
                    '/tr/account/',
                    '/ar/cart/',
                    '/ar/afrekenen/',
                    '/ar/account/',
                    '/fa/cart/',
                    '/fa/afrekenen/',
                    '/fa/account/',
                    '/pl/cart/',
                    '/pl/afrekenen/',
                    '/pl/account/',
                    '/uk/cart/',
                    '/uk/afrekenen/',
                    '/uk/account/',
                    '/admin',
                    '/api/',
                    '/voorbeeld/',
                    '/*?s=',
                    '/*?add-to-cart=',
                ],
                userAgent: '*',
            },
            sitemap: `${SITE}/sitemap.xml`,
        });
    });

    it.each(['local', 'test', undefined])(
        'closes everything in the mode %s',
        async (mode) => {
            vi.stubEnv('SHOP_MODE', mode);
            expect(await robots()).toEqual({
                rules: { disallow: '/', userAgent: '*' },
            });
        },
    );
});
