import { describe, expect, it } from 'vitest';

import { insideAddress } from '~/features/addresses/inside-address';
import type { AddressBook } from '~/features/addresses/types';

const BOOK: AddressBook = {
    dutch: new Map([['/tim/', '/team/']]),
    live: new Set(['/', '/account/', '/team/', '/winkelmandje/']),
    local: new Map(),
    reads: new Map([
        ['/producten/', 'order'],
        ['/artikelen/', 'articles'],
        ['/scherm/', 'staff'],
        ['/hallo/', 'visitor'],
    ]),
    welcome: null,
};

function inside(path: string, search = '', isStaff = false): string {
    const found = insideAddress(BOOK, { isStaff, path, search });
    return `${found.path}${found.search}`;
}

describe('the page behind an address', () => {
    it.each([
        ['/', '?gclid=a', '/'],
        ['/team/', '?x=1', '/team/'],
        ['/tim/', '?x=1', '/tim/'],
        ['/gerecht/pizza/', '?gclid=a', '/gerecht/pizza/'],
        ['/producten/', '?utm_source=a', '/~order/producten/'],
        ['/zoeken/', '', '/zoeken/'],
    ])('is one kept page for %s%s', (path, search, expected) => {
        expect(inside(path, search)).toBe(expected);
    });

    it.each([
        ['/producten/', '?pagina=2', '/~list/pagina%3D2/~order/producten/'],
        [
            '/artikelen/',
            '?onderwerp=a',
            '/~list/onderwerp%3Da/~articles/artikelen/',
        ],
        ['/pakketten/', '?categorie=a', '/~list/categorie%3Da/pakketten/'],
        [
            '/kenmerk/pittig/',
            '?pagina=2',
            '/~list/pagina%3D2/~place/kenmerk/pittig/',
        ],
        [
            '/categorie/pizza/',
            '?zoek=a%2Fb&gclid=1',
            '/~list/zoek%3Da%252Fb%26gclid%3D1/~place/categorie/pizza/',
        ],
    ])('holds the question of %s%s', (path, search, expected) => {
        expect(inside(path, search)).toBe(expected);
    });

    it('is made for one visitor when a person counts', () => {
        expect(inside('/hallo/', '?code=a')).toBe('/~visit/hallo/?code=a');
        expect(inside('/scherm/', '?ontwerp=a')).toBe('/~board/scherm/');
        expect(inside('/scherm/', '?ontwerp=a', true)).toBe(
            '/~visit/scherm/?ontwerp=a',
        );
    });

    it('keeps the question of the account, which is a page of Payload too', () => {
        expect(inside('/account/', '?terug=a')).toBe('/account/?terug=a');
    });

    it.each([
        ['/account/', 'terug=afrekenen'],
        ['/account/adres/', 'nieuw=1'],
        ['/account/bestellingen/', 'pagina=2'],
        ['/account/link/', 'soort=adres'],
        ['/account/loyaliteit/', 'pagina=2'],
        ['/account/opnieuw/', 'bestelling=1042&code=a'],
        ['/account/verlanglijst/', 'pagina=2'],
        ['/account/wachtwoord-vergeten/', 'code=a'],
        ['/afmelden/', 'code=a'],
        ['/afrekenen/', 'code=a'],
        ['/afrekenen/bestelling-ontvangen/1042/', 'code=a'],
        ['/afrekenen/betalen/1042/', 'code=a'],
        ['/afrekenen/testbestelling/', 'code=a'],
        ['/mijn-gegevens/', 'code=a'],
        ['/nieuwsbrief/bevestigd/', 'code=a'],
        ['/voorraadmelding/', 'code=a'],
        ['/winkelmail/', 'code=a'],
    ])('keeps the question of %s, also as a page of Payload', (path, words) => {
        const book = { ...BOOK, live: new Set([...BOOK.live, path]) };
        expect(
            insideAddress(book, { isStaff: false, path, search: `?${words}` }),
        ).toEqual({ path, search: `?${words}` });
    });

    it('stays as it is for an unknown page', () => {
        expect(inside('/onbekend/', '?a=b')).toBe('/onbekend/?a=b');
    });
});
