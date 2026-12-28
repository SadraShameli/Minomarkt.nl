import { describe, expect, it } from 'vitest';

import { headersOfPage } from '~/features/addresses/kept-pages';

const BROWSER = 'Mozilla/5.0 (example)';
const BY_SCRIPT = { 'sec-fetch-dest': 'empty' } as const;

function isPerVisit(path: string, search = '', more: object = {}): boolean {
    const given = new Headers({ 'user-agent': BROWSER, ...more });
    const name = headersOfPage(given, path, search).get('user-agent');
    expect(given.get('user-agent')).toBe(BROWSER);
    expect([BROWSER, `${BROWSER} MinoPerVisit`]).toContain(name);
    return name !== BROWSER;
}

describe('a page that is made for one visit', () => {
    it.each([
        '/',
        '/menu/',
        '/contact/',
        '/kennisbank/deeg/',
        '/gerecht/pizza/',
        '/pakketten/feest/',
        '/pakketten/',
        '/zoeken/',
        '/categorie/pizza/',
        '/dieet/vegan/',
        '/~order/producten/',
        '/~articles/kennisbank/',
        '/~board/menu-tv/',
        '/~list/pagina%3D2/~order/producten/',
        '/~list/kenmerk%3Dpittig/~place/categorie/pizza/',
        '/api/requests/start',
        '/monitoring',
    ])('is not %s', (path) => {
        expect(isPerVisit(path)).toBe(false);
    });

    it.each([
        '/~missing/',
        '/account/',
        '/account/bestellingen/',
        '/admin/collections/pages',
        '/afrekenen/',
        '/categorie/',
        '/gerecht/',
        '/menu-scherm/nl/kaart',
        '/mijn-gegevens/',
        '/voorbeeld/nl/pages/1/',
        '/winkelmandje/',
        '/~list/zoek%3Dkip/zoeken/',
        '/~list/pagina%3D2%26gclid%3Da/~place/categorie/pizza/',
        '/~visit/besloten/',
    ])('is %s', (path) => {
        expect(isPerVisit(path)).toBe(true);
    });

    it.each(['?gclid=a', '?kenmerk=pittig', '?code=secret'])(
        'is every page with %s, also when a script asks',
        (search) => {
            expect(isPerVisit('/menu/', search)).toBe(true);
            expect(isPerVisit('/menu/', search, BY_SCRIPT)).toBe(true);
        },
    );

    it('is loaded by the scripts of the site as Next.js does it', () => {
        expect(isPerVisit('/account/', '', BY_SCRIPT)).toBe(false);
        expect(isPerVisit('/~missing/', '', BY_SCRIPT)).toBe(true);
    });
});
