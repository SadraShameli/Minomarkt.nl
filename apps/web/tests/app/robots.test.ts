import { afterEach, describe, expect, it, vi } from 'vitest';

import robots from '~/app/robots';

const { SITE, startContent } = vi.hoisted(() => ({
    SITE: 'https://shop.example.test',
    startContent: vi.fn(),
}));

vi.mock('next/server', () => ({ connection: () => Promise.resolve() }));
vi.mock('~/environment', () => ({ environment: { SITE_ADDRESS: SITE } }));
vi.mock('~/server/content/start', () => ({ startContent }));

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('the robots file', () => {
    it('starts the content without waiting for it', async () => {
        startContent.mockReturnValueOnce(new Promise(() => undefined));
        await expect(robots()).resolves.toBeDefined();
        expect(startContent).toHaveBeenCalledOnce();
    });

    it('closes the private addresses and names the sitemap', async () => {
        vi.stubEnv('SHOP_MODE', 'live');
        expect(await robots()).toEqual({
            rules: {
                allow: '/api/media/file/',
                disallow: [
                    '/winkelmandje/',
                    '/afrekenen/',
                    '/account/',
                    '/zoeken/',
                    '/en/cart/',
                    '/en/checkout/',
                    '/en/account/',
                    '/en/search/',
                    '/de/warenkorb/',
                    '/de/kasse/',
                    '/de/konto/',
                    '/de/suche/',
                    '/tr/sepet/',
                    '/tr/odeme/',
                    '/tr/hesap/',
                    '/tr/arama/',
                    '/ar/cart/',
                    '/ar/checkout/',
                    '/ar/account/',
                    '/ar/search/',
                    '/fa/cart/',
                    '/fa/checkout/',
                    '/fa/account/',
                    '/fa/search/',
                    '/pl/koszyk/',
                    '/pl/kasa/',
                    '/pl/konto/',
                    '/pl/szukaj/',
                    '/uk/cart/',
                    '/uk/checkout/',
                    '/uk/account/',
                    '/uk/search/',
                    '/admin',
                    '/api/',
                    '/voorbeeld/',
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
