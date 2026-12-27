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
    redirects: new Map<string, string | null>([
        ['/about/', '/contact/'],
        ['/contact/', '/producten/'],
        ['/concept/', null],
        ['/eerste/', '/tweede/'],
        ['/tweede/', '/gerecht/pizza-test/'],
        ['/kaart.pdf', '/producten/'],
        ['/met-vraag/', '/producten/?_product_category=kapsalon#lijst'],
        ['/rond/', '/om/'],
        ['/om/', '/rond/'],
        ['/elders/', 'https://other.example.test/pagina/'],
        ['/actie/', '/contact/'],
        ['/oude-actie/', '/actie/'],
        ['/vroeger/', '/weg/'],
    ]),
    removed: new Set(['/contact/', '/weg/']),
    temporary: new Set(['/actie/']),
    welcome: null,
};

function resolveAddress(address: string, known: AddressBook) {
    return resolveIn(address, known, Locale.Dutch);
}

const page: AddressAnswer = { kind: AddressAnswerKind.Page };
const gone: AddressAnswer = { kind: AddressAnswerKind.Gone };
const untouched: AddressAnswer = { kind: AddressAnswerKind.Untouched };

function moved(address: string, isTemporary = false): AddressAnswer {
    return { address, isTemporary, kind: AddressAnswerKind.Moved };
}

describe('resolveAddress', () => {
    it.each([
        '/',
        '/?s=pizza',
        '/producten/?_paged=2&utm_source=qr',
        '/gerecht/pizza-test/?proef=12',
        '/caf%C3%A9/',
        '/caf%c3%a9/',
        '/contact/',
    ])('shows the page at %s', (address) => {
        expect(resolveAddress(address, book)).toEqual(page);
    });

    it.each([
        ['a redirect', '/about/', '/contact/'],
        ['a redirect without a slash', '/about', '/contact/'],
        ['a page without a slash', '/contact', '/contact/'],
        [
            'capitals and double slashes',
            '//Product//Pizza-Test',
            '/gerecht/pizza-test/',
        ],
        ['two redirects in a row', '/eerste/', '/gerecht/pizza-test/'],
        ['a file with a redirect', '/kaart.pdf', '/producten/'],
        [
            'what stands after the question mark',
            '/about?utm_source=mail&a=1',
            '/contact/?utm_source=mail&a=1',
        ],
        [
            'a target with its own question',
            '/met-vraag/?utm_source=x',
            '/producten/?_product_category=kapsalon&utm_source=x#lijst',
        ],
        ['another site', '/elders/', 'https://other.example.test/pagina/'],
        ['an own path in capitals', '/Account/', '/account/'],
    ])('makes one step for %s', (_name, address, target) => {
        expect(resolveAddress(address, book)).toEqual(moved(target));
    });

    it.each([
        ['an unknown address', '/bestaat-niet/'],
        ['a target that is not live', '/concept/'],
        ['a circle', '/rond/'],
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
        '/api/afmelden?key=example',
        '/admin/collections/pages',
        '/internal/addresses',
        '/account/bestellingen/',
        '/afrekenen/bestelling-ontvangen/12/?key=example',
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

    it.each([
        ['itself', '/actie/?utm_source=x', '/contact/?utm_source=x'],
        ['a step on the way', '/oude-actie/', '/contact/'],
    ])('is temporary when %s is', (_name, address, target) => {
        expect(resolveAddress(address, book)).toEqual(moved(target, true));
    });

    it.each(['/weg/', '/weg', '/vroeger/'])(
        'says that %s is removed for good',
        (address) => {
            expect(resolveAddress(address, book)).toEqual({
                kind: AddressAnswerKind.Removed,
            });
        },
    );

    it('prefers a live page to a redirect', () => {
        expect(resolveAddress('/contact/', book)).toEqual(page);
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
        expect(
            resolveIn('/Gerecht/Pizza-Probna', book, Locale.Polish),
        ).toEqual(moved('/gerecht/pizza-probna/'));
    });

    it('may be a fixed word that the owner typed as well', () => {
        const typed = {
            ...book,
            local: new Map([['/contact/', { pl: '/kontakt/' }]]),
        };
        expect(resolveIn('/contact/', typed, Locale.Polish)).toEqual(page);
    });

    it('is right at once after an old redirect', () => {
        expect(resolveIn('/eerste/', book, Locale.Polish)).toEqual(
            moved('/gerecht/pizza-probna/'),
        );
    });
});
