import type { Menu } from '@minomarkt/shared/shapes/catalogue';
import { Locale } from '@minomarkt/shared/values/locale';
import { expect, it } from 'vitest';

import {
    localPathsOf,
    typedAddressIn,
} from '~/features/addresses/menu-places';

import { sampleDish } from '../../sample-dish';

const MENU: Menu = {
    addresses: { current: { friet: { pl: 'frytki' } }, former: [] },
    categories: [],
    dishes: [sampleDish('friet'), sampleDish('kapsalon')],
    packages: [],
    terms: [],
};

it.each([
    ['/product/friet/', '/product/frytki/'],
    ['/product/friet/?a=1#reviews', '/product/frytki/?a=1#reviews'],
    ['/product/kapsalon/', '/product/kapsalon/'],
    ['/producten/?_product_category=friet', undefined],
    ['https://other.example.test/product/friet/', undefined],
    ['#friet', undefined],
])('an address that somebody typed, %s, gets its word', (typed, wanted) => {
    const paths = localPathsOf(MENU, Locale.Polish);
    expect(typedAddressIn(typed, paths)).toBe(wanted ?? typed);
    const dutch = localPathsOf(MENU, Locale.German);
    expect(typedAddressIn(typed, dutch)).toBe(typed);
});
