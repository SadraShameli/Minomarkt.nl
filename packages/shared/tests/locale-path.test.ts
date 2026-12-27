import {
    explicitLocalePath,
    languageAlternates,
    localizedPath,
    splitLocale,
} from '@minomarkt/shared/locale-path';
import { Locale } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

describe('the language of an address', () => {
    it.each([
        ['/', null, '/'],
        ['/cart/', null, '/cart/'],
        ['/en', 'en', '/'],
        ['/en/', 'en', '/'],
        ['/en?s=pizza', 'en', '/?s=pizza'],
        ['/tr/cart/?a=1', 'tr', '/cart/?a=1'],
        ['/AR/cart/', 'ar', '/cart/'],
        ['/entree/', null, '/entree/'],
        ['/depot/', null, '/depot/'],
    ])('is taken off %s', (address, locale, pathname) => {
        expect(splitLocale(address)).toEqual({ locale, pathname });
    });

    it.each([
        ['/', Locale.English, '/en'],
        ['/?s=pizza', Locale.English, '/en?s=pizza'],
        ['/#vragen', Locale.English, '/en#vragen'],
        ['/cart/', Locale.Arabic, '/ar/cart/'],
        ['/cart/', Locale.Dutch, '/cart/'],
        ['/en/cart/', Locale.Dutch, '/cart/'],
        ['/en/cart/', Locale.English, '/en/cart/'],
        ['/en/cart/', Locale.Ukrainian, '/uk/cart/'],
    ])('is put before %s in %s', (address, locale, wanted) => {
        expect(localizedPath(address, locale)).toBe(wanted);
        expect(localizedPath(wanted, locale)).toBe(wanted);
    });

    it.each([
        'tel:+31200000000',
        'mailto:winkel@example.test',
        'https://other.example.test/cart/',
        '//other.example.test/',
        '#gerechten',
        '?s=pizza',
        '/api/media/file/kaart.pdf',
        '/admin',
        '/menu-bestanden/kaart?type=pdf',
        '/robots.txt',
    ])('is never put before %s', (address) => {
        expect(localizedPath(address, Locale.English)).toBe(address);
        expect(explicitLocalePath(address, Locale.Dutch)).toBe(address);
    });

    it.each(['/feeds/', '/apis/', '/foo.php', '/product/7.5-cola/'])(
        'is put before a page that only looks like one without: %s',
        (address) => {
            expect(localizedPath(address, Locale.English)).toBe(
                `/en${address}`,
            );
        },
    );

    it('stands in the address of Dutch when it is a choice', () => {
        expect(explicitLocalePath('/', Locale.Dutch)).toBe('/nl');
        expect(explicitLocalePath('/en/cart/', Locale.Dutch)).toBe('/nl/cart/');
    });

    it('gives Google every language, and Dutch for all others', () => {
        expect(languageAlternates('/pakketten/', LOCALES)).toEqual({
            ar: '/ar/pakketten/',
            de: '/de/pakketten/',
            en: '/en/pakketten/',
            fa: '/fa/pakketten/',
            nl: '/pakketten/',
            pl: '/pl/pakketten/',
            tr: '/tr/pakketten/',
            uk: '/uk/pakketten/',
            'x-default': '/pakketten/',
        });
    });

    it('leaves out a language that the page does not have', () => {
        expect(
            languageAlternates('/pakketten/', [Locale.Dutch, Locale.Polish]),
        ).toEqual({
            nl: '/pakketten/',
            pl: '/pl/pakketten/',
            'x-default': '/pakketten/',
        });
    });
});
