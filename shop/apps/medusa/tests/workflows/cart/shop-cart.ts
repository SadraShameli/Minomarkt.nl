import type {
    CartRow,
    ShopCart,
} from '../../../src/workflows/cart/read-cart.ts';
import { NEW_NOTES } from '../../../src/workflows/cart/read-cart.ts';

const DISHES = {
    grill: { dishCents: 1245, vatRate: 900 },
    toast: { dishCents: 795, vatRate: 900 },
    soup: { dishCents: 550, vatRate: 900 },
    fries: { dishCents: 333, vatRate: 900 },
    beer: { dishCents: 370, vatRate: 2100 },
} as const;

type DishName = keyof typeof DISHES;

export function rowOf(
    dish: DishName,
    pieces = 1,
    changes: Partial<CartRow> = {},
): CartRow {
    const { dishCents, vatRate } = DISHES[dish];
    return {
        categoryIds: [],
        choices: [],
        depositCents: 0,
        dishCents,
        dishId: dish,
        id: `line_${dish}`,
        isOffer: false,
        name: dish,
        package: null,
        pieces,
        position: 0,
        requiresShipping: true,
        saved: {
            choices: [],
            isCustomPrice: true,
            isTaxInclusive: true,
            package: changes.package ?? null,
            unitPrice: dishCents / 100,
        },
        variantId: `variant_${dish}`,
        vatRate,
        ...changes,
    };
}

export function cartWith(
    lines: readonly CartRow[],
    changes: Partial<ShopCart> = {},
): ShopCart {
    return {
        addressId: 'address_1',
        adjustments: [],
        currencyCode: 'eur',
        customer: null,
        depositLine: null,
        email: null,
        firstName: null,
        id: 'cart_1',
        lastName: null,
        lines,
        lostPackageKeys: [],
        notes: NEW_NOTES,
        phone: null,
        promotions: [],
        regionId: 'reg_nl',
        touchedAt: new Date('2027-01-09T12:00:00.000Z'),
        ...changes,
    };
}
