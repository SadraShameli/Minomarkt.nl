import { Locale } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

import { resolveAddress as resolveIn } from '~/features/addresses/resolve';
import {
    type AddressAnswer,
    AddressAnswerKind,
    type AddressBook,
} from '~/features/addresses/types';

const book: AddressBook = {
    dutch: new Map([
        ['/gerecht/pizza-probna/', '/gerecht/pizza-test/'],
        ['/gerecht/test-pizza/', '/gerecht/pizza-test/'],
    ]),
    local: new Map([
        [
            '/gerecht/pizza-test/',
            {
                en: '/gerecht/test-pizza/',
                pl: '/gerecht/pizza-probna/',
            },
        ],
    ]),
    live: new Set([
        '/',
        '/café/',
        '/contact/',
        '/kennisbank/',
        '/kennisbank/wat-is-lahmacun/',
        '/pakketten/',
        '/categorie/kapsalon/',
        '/gerecht/pizza-test/',
        '/producten/',
    ]),
    welcome: null,
    withAnyQuery: new Set(),
};

function resolveAddress(address: string, known: AddressBook) {
    return resolveIn(address, known, Locale.Dutch);
}

const page: AddressAnswer = { kind: AddressAnswerKind.Page };
const gone: AddressAnswer = { kind: AddressAnswerKind.Gone };
const untouched: AddressAnswer = { kind: AddressAnswerKind.Untouched };

function moved(address: string): AddressAnswer {
    return { address, kind: AddressAnswerKind.Moved };
}

describe('resolveAddress', () => {
    it.each([
        '/',
        '/producten/?pagina=2&utm_source=qr',
        '/gerecht/pizza-test/?proef=12',
        '/caf%C3%A9/',
        '/caf%c3%a9/',
        '/contact/',
    ])('shows the page at %s', (address) => {
        expect(resolveAddress(address, book)).toEqual(page);
    });

    it.each([
        ['a page without a slash', '/contact', '/contact/'],
        [
            'capitals and double slashes',
            '//Gerecht//Pizza-Test',
            '/gerecht/pizza-test/',
        ],
        [
            'what stands after the question mark',
            '/contact?utm_source=mail&a=1',
            '/contact/?utm_source=mail&a=1',
        ],
        ['an own path in capitals', '/Account/', '/account/'],
    ])('makes one step for %s', (_name, address, target) => {
        expect(resolveAddress(address, book)).toEqual(moved(target));
    });

    it.each([
        ['an unknown address', '/bestaat-niet/'],
        ['an unknown category', '/categorie/niets/'],
    ])('gives nothing for %s', (_name, address) => {
        expect(resolveAddress(address, book)).toEqual(gone);
    });

    it.each([
        '/api/webhooks/mollie',
        '/api/print/connector/claim',
        '/api/print/connector/heartbeat',
        '/api/print/connector/begin',
        '/api/print/connector/result',
        '/print/receipt-thermal.css',
        '/api/webhooks/telegram/example',
        '/api/webhooks/brevo?token=example',
        '/api/mail-events',
        '/api/afmelden?code=example',
        '/admin/collections/pages',
        '/internal/addresses',
        '/account/bestellingen/',
        '/zoeken/?zoek=pizza',
        '/afrekenen/bestelling-ontvangen/12/?code=example',
        '/onbekend/foto.jpg',
        '/menu-bestanden/menu-classic-1.png',
        '/feed/',
        '/sitemap.xml',
        '/robots.txt',
        '/llms.txt',
        '/.well-known/change-password',
        '/kapot%/',
    ])('leaves %s to others', (address) => {
        expect(resolveAddress(address, book)).toEqual(untouched);
    });
});

describe('the word of a dish in a language', () => {
    it.each([
        [Locale.Polish, '/gerecht/pizza-probna/'],
        [Locale.English, '/gerecht/test-pizza/'],
        [Locale.German, '/gerecht/pizza-test/'],
        [Locale.Dutch, '/gerecht/pizza-test/'],
    ])('is the only page of the dish in %s', (locale, own) => {
        for (const asked of [
            '/gerecht/pizza-probna/',
            '/gerecht/pizza-test/',
            '/gerecht/test-pizza/',
        ]) {
            expect(resolveIn(`${asked}?a=1`, book, locale)).toEqual(
                asked === own ? page : gone,
            );
        }
    });

    it('is written in one way', () => {
        expect(resolveIn('/Gerecht/Pizza-Probna', book, Locale.Polish)).toEqual(
            moved('/gerecht/pizza-probna/'),
        );
    });

    it('may be a fixed word that the owner typed as well', () => {
        const typed = {
            ...book,
            local: new Map([['/contact/', { pl: '/kontakt/' }]]),
        };
        expect(resolveIn('/contact/', typed, Locale.Polish)).toEqual(page);
    });
});
