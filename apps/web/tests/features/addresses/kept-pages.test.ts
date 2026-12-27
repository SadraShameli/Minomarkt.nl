import { describe, expect, it } from 'vitest';

import { mayBeKept } from '~/features/addresses/kept-pages';

describe('a page that is kept for everybody', () => {
    it.each([
        '/',
        '/~/',
        '/menu/',
        '/contact/',
        '/kennisbank/deeg/',
        '/gerecht/pizza/',
        '/pakketten/feest/',
    ])('may be %s', (path) => {
        expect(mayBeKept(path, '')).toBe(true);
    });

    it.each([
        '/account/',
        '/account/bestellingen/',
        '/admin/collections/pages',
        '/afrekenen/',
        '/categorie/pizza/',
        '/dieet/vegan/',
        '/gerecht/',
        '/menu-scherm/nl/kaart',
        '/mijn-gegevens/',
        '/pakketten/',
        '/voorbeeld/nl/pages/1/',
        '/winkelmandje/',
        '/zoeken/',
    ])('is never %s', (path) => {
        expect(mayBeKept(path, '')).toBe(false);
    });

    it.each(['?gclid=a', '?kenmerk=pittig', '?key=secret'])(
        'never comes from an address with %s',
        (search) => {
            expect(mayBeKept('/menu/', search)).toBe(false);
        },
    );
});
