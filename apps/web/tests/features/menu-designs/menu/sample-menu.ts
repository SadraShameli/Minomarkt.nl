import type { Business } from '~/features/menu-designs/menu/business';
import {
    indexMenu,
    type MenuIndex,
} from '~/features/menu-designs/menu/menu-index';
import type { MenuItem } from '~/features/menu-designs/menu/menu-item';

import { DUTCH_MENU } from '../words-in';

const BUSINESS: Business = {
    addressLine: 'Voorbeeldstraat 1, 1234 AB Voorbeeldstad',
    deliveryService: 'Thuisbezorgd',
    deliveryUrl: '',
    email: 'info@example.test',
    locality: '',
    logo: null,
    name: 'Voorbeeld',
    openingGroups: [],
    phone: '020 000 1234',
    siteHost: 'shop.example.test',
    storePhoto: null,
    streetAndCity: 'Voorbeeldstraat 1, Voorbeeldstad',
};

export function sampleMenu(
    lists: Readonly<Record<string, readonly MenuItem[]>>,
): MenuIndex {
    return indexMenu(
        {
            business: BUSINESS,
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
