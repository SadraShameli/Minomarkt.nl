import type {
    Category,
    Menu,
    Package,
} from '@minomarkt/shared/shapes/catalogue';
import { PriceRule } from '@minomarkt/shared/values/catalogue';

export function makeCategory(
    id: string,
    values: Partial<Category> = {},
): Category {
    return {
        id,
        parentId: null,
        address: id,
        name: id,
        shortName: id,
        kind: null,
        text: '',
        photo: null,
        position: 0,
        homePosition: null,
        hiddenPlaces: [],
        bestSoldDishIds: [],
        searchTitle: '',
        searchDescription: '',
        titleLanguages: [],
        updatedAt: '2027-01-04T09:00:00.000Z',
        ...values,
    };
}

export function makePackage(
    id: string,
    values: Partial<Package> = {},
): Package {
    return {
        id,
        googleId: id,
        address: id,
        name: id,
        subtitle: '',
        description: '',
        photo: null,
        squarePhoto: null,
        items: [],
        price: { rule: PriceRule.Sum },
        priceCents: 1000,
        dishesCents: 1000,
        requiredCents: 0,
        savingCents: 0,
        available: true,
        unavailableDishIds: [],
        position: 0,
        salesRank: null,
        searchTitle: '',
        searchDescription: '',
        titleLanguages: [],
        updatedAt: '2027-01-04T09:00:00.000Z',
        ...values,
    };
}

export function makeMenu(values: Partial<Menu> = {}): Menu {
    return {
        offers: [],
        dishes: [],
        packages: [],
        categories: [],
        terms: [],
        ...values,
    };
}
