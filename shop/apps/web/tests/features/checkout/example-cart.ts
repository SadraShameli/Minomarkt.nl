import { calculateAmounts } from '@minomarkt/money';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import {
    CoolingOff,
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
    contact: { firstName: 'Noor', phone: '0201234567' },
    coolingOff: { answer: CoolingOff.None, dishes: [] },
    count: 1,
    coupons: [],
    extras: [],
    firstPickup: null,
    lines: [],
    mark: 'one',
    mayAskReview: true,
    mayAskReview: true,
    method: null,
    note: '',
    openOrder: null,
    packages: [],
    pickup: null,
    points: null,
    preorder: null,
    problems: [],
    removed: [],
    reviewRefused: false,
    way: null,
    welcome: { applied: false, missingCents: 0, remembered: false },
};
