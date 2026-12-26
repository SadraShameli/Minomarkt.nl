import { PointsSettings } from '@minomarkt/shared/settings/points';
import { DepositMode } from '@minomarkt/shared/values/order';
import { readPointsRules } from '@minomarkt/money';
import { describe, expect, it } from 'vitest';

import { amountsOf } from '../../../src/workflows/cart/apply-amounts.ts';
import {
    NEW_NOTES,
    type ShopCart,
} from '../../../src/workflows/cart/read-cart.ts';
import { pointsOf } from '../../../src/workflows/cart-reading/cart-points.ts';
import { cartWith, rowOf } from '../cart/shop-cart.ts';

const member = {
    customer: { email: 'klant@example.test', id: 'cus_1' },
} as const;

function pointsFor(
    cart: ShopCart,
    free: number,
    settings = PointsSettings.parse({}),
) {
    const depositMode = DepositMode.Off;
    return pointsOf(cart, {
        amounts: amountsOf(cart, [], {
            depositMode,
            points: readPointsRules(settings),
        }),
        coupons: [],
        depositMode,
        free,
        settings,
    });
}

describe('the points of a cart', () => {
    it('tell a guest what the order would give', () => {
        expect(pointsFor(cartWith([rowOf('grill')]), 0)).toEqual({
            balance: 0,
            earned: 12,
            earnedCents: 60,
            needed: 50,
            neededForCents: 250,
            signedIn: false,
            spendable: 0,
            spendableCents: 0,
            spent: 0,
            spentCents: 0,
        });
    });

    it.each([
        ['nothing below the minimum', 38, 0, 12],
        ['the whole balance', 80, 80, 0],
        ['no more than the dishes cost', 900, 249, 0],
    ])('let a member spend %s', (_name, free, spendable, needed) => {
        expect(
            pointsFor(cartWith([rowOf('grill')], member), free),
        ).toMatchObject({ balance: free, needed, signedIn: true, spendable });
    });

    it('show what is spent already', () => {
        const cart = cartWith([rowOf('grill')], {
            ...member,
            notes: { ...NEW_NOTES, pointsWanted: 60 },
        });
        expect(pointsFor(cart, 80)).toMatchObject({
            spendable: 80,
            spent: 60,
            spentCents: 300,
        });
    });

    it('are not there while the programme is off', () => {
        expect(
            pointsFor(
                cartWith([rowOf('grill')], member),
                80,
                PointsSettings.parse({ enabled: false }),
            ),
        ).toBeNull();
    });
});
