import type { Menu } from '@minomarkt/shared/shapes/catalogue';
import { Locale } from '@minomarkt/shared/values/locale';
import { sampleDish } from '@minomarkt/web/tests/sample-dish';
import { expect, it } from 'vitest';

import {
    localPathsOf,
    typedAddressIn,
    withLocalLinks,
} from '~/features/addresses/menu-places';

const MENU: Menu = {
    addresses: { current: { friet: { pl: 'frytki' } }, former: [] },
    categories: [
        {
            address: 'snacks',
            bestSoldDishIds: [],
            hiddenPlaces: [],
            homePosition: null,
            id: 'snacks',
            kind: null,
            name: 'Snacks',
            parentId: null,
            photo: null,
            position: 0,
            searchDescription: '',
            searchTitle: '',
            shortName: 'Snacks',
            text: '',
            titleLanguages: [],
            updatedAt: '2027-01-04T09:00:00.000Z',
        },
    ],
    dishes: [sampleDish('friet'), sampleDish('kapsalon')],
    packages: [],
    terms: [],
};

it.each([
    ['/gerecht/friet/', '/gerecht/frytki/'],
    ['/gerecht/friet/?a=1#reviews', '/gerecht/frytki/?a=1#reviews'],
    ['/gerecht/kapsalon/', '/gerecht/kapsalon/'],
    ['/producten/?_product_category=friet', undefined],
    ['https://other.example.test/gerecht/friet/', undefined],
    ['#friet', undefined],
])('an address that somebody typed, %s, gets its word', (typed, wanted) => {
    const paths = localPathsOf(MENU, Locale.Polish);
    expect(typedAddressIn(typed, paths)).toBe(wanted ?? typed);
    const dutch = localPathsOf(MENU, Locale.German);
    expect(typedAddressIn(typed, dutch)).toBe(typed);
});

it('a link in the text of a category gets its word too', () => {
    const [category] = MENU.categories;
    const text = (word: string) =>
        `Ook lekker: <a href="/gerecht/${word}/">friet</a> of <a href="/menu/">meer</a>.`;
    const menu = {
        ...MENU,
        categories: category ? [{ ...category, text: text('friet') }] : [],
    };
    const shown = (locale: Locale) =>
        withLocalLinks(menu, locale).categories.map((one) => one.text);
    expect(shown(Locale.Polish)).toEqual([text('frytki')]);
    expect(shown(Locale.Dutch)).toEqual([text('friet')]);
});
