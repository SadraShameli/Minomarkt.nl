import { sampleItem } from '@minomarkt/web/tests/features/menu-designs/menu/sample-item';
import { DUTCH_MENU } from '@minomarkt/web/tests/features/menu-designs/words-in';

import type { Business } from '~/features/menu-designs/menu/business';
import {
    indexMenu,
    type MenuIndex,
} from '~/features/menu-designs/menu/menu-index';
import type { MenuItem } from '~/features/menu-designs/menu/menu-item';

const BUSINESS: Business = {
    addressLine: 'Voorbeeldstraat 1, 1234 AB Voorbeeldstad',
    deliveryService: 'Thuisbezorgd',
    deliveryUrl: 'https://delivery.example.test/',
    email: 'info@example.test',
    locality: 'Voorbeeldwijk',
    logo: null,
    name: 'Voorbeeld',
    openingGroups: [],
    phone: '020 000 1234',
    siteHost: 'shop.example.test',
    storePhoto: null,
    streetAndCity: 'Voorbeeldstraat 1, Voorbeeldstad',
};

export const NO_LISTS = {
    trifold_flap_categories: [],
    trifold_left_categories: [],
    trifold_middle_categories: [],
    trifold_middle_panel_products: [],
    trifold_right_box_products: [],
    trifold_right_categories: [],
} as const;

export function dishes(
    name: string,
    count: number,
    changes: Partial<MenuItem> = {},
): MenuItem[] {
    return Array.from({ length: count }, (_, place) =>
        sampleItem(`${name}-${place + 1}`, changes),
    );
}

export function menuOf(
    lists: Readonly<Record<string, readonly MenuItem[]>>,
    business: Partial<Business> = {},
): MenuIndex {
    return indexMenu(
        {
            business: { ...BUSINESS, ...business },
            categories: Object.entries(lists).map(([name, items]) => ({
                description: '',
                id: name,
                image: null,
                itemIds: items.map(({ id }) => id),
                name,
            })),
            items: Object.values(lists).flat(),
        },
        DUTCH_MENU,
    );
}
