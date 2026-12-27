import {
    explicitLocalePath,
    insideLocalePath,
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
        ['/tr/sepet/?a=1', 'tr', '/cart/?a=1'],
        ['/tr/cart/', 'tr', '/cart/'],
        ['/tr/warenkorb/', 'tr', '/cart/'],
        ['/nl/koszyk/', 'nl', '/cart/'],
        ['/AR/cart/', 'ar', '/cart/'],
        ['/koszyk/', null, '/koszyk/'],
        ['/winkelmandje/?a=1', null, '/cart/?a=1'],
        [
            '/afrekenen/bestelling-ontvangen/1042/?key=a',
            null,
            '/afrekenen/order-received/1042/?key=a',
        ],
        [
            '/pl/kasa/zamowienie-przyjete/1042/paragon/?key=a',
            'pl',
            '/afrekenen/order-received/1042/bon/?key=a',
        ],
        ['/pl/danie/kasa/', 'pl', '/product/kasa/'],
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
        ['/cart/', Locale.Dutch, '/winkelmandje/'],
        ['/cart/', Locale.Polish, '/pl/koszyk/'],
        ['/product-category/dania/', Locale.Polish, '/pl/kategoria/dania/'],
        ['/cookiebeleid/', Locale.Ukrainian, '/uk/cookie-policy/'],
        ['/account/adres/', Locale.German, '/de/konto/adresse/'],
        ['/product/menu/#reviews', Locale.German, '/de/gericht/menu/#reviews'],
        [
            '/account/link/open?code=a',
            Locale.German,
            '/de/konto/link/oeffnen?code=a',
        ],
        ['/en/cart/', Locale.Dutch, '/winkelmandje/'],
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

    it.each(['/feeds/', '/apis/', '/foo.php', '/onbekend/7.5-cola/'])(
        'is put before a page that only looks like one without: %s',
        (address) => {
            expect(localizedPath(address, Locale.English)).toBe(
                `/en${address}`,
            );
        },
    );

    it('stands in the address of Dutch when it is a choice', () => {
        expect(explicitLocalePath('/', Locale.Dutch)).toBe('/nl');
        expect(explicitLocalePath('/en/cart/', Locale.Dutch)).toBe(
            '/nl/winkelmandje/',
        );
    });

    it('is all that changes for a page inside the site', () => {
        expect(insideLocalePath('/cart/', Locale.Polish)).toBe('/pl/cart/');
        expect(insideLocalePath('/?s=pizza', Locale.Polish)).toBe(
            '/pl?s=pizza',
        );
    });
});
