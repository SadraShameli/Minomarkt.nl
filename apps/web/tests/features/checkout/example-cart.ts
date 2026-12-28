import { calculateAmounts } from '@minomarkt/money';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import {
    DepositMode,
    PointsMaximum,
    PointsRounding,
} from '@minomarkt/shared/values/order';

export const EXAMPLE_CART: CartView = {
    amounts: calculateAmounts({
        depositMode: DepositMode.Off,
        discountsAsAdded: [],
        lines: [],
        packages: [],
        points: {
            earnRateTenths: 10,
            maximum: { kind: PointsMaximum.None },
            minimumPoints: 50,
            rounding: PointsRounding.Floor,
            valueHundredths: 500,
        },
    }),
    changes: [],
    contact: { firstName: 'Noor', phone: '0200001234' },
    count: 1,
    coupons: [],
    extras: [],
    firstPickup: null,
    keptUntil: '2027-01-11T12:00:00.000Z',
    lines: [],
    mark: 'one',
    method: null,
    note: '',
    openOrder: null,
    packages: [],
    pickup: null,
    pickupByShop: false,
    points: null,
    preorder: null,
    problems: [],
    removed: [],
    way: null,
    welcome: { applied: false, remembered: false },
};
