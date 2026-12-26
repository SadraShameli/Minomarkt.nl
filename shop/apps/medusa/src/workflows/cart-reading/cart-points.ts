import type { MedusaContainer } from '@medusajs/framework/types';
import { readPointsRules, worthOfPoints } from '@minomarkt/money';
import type { PointsSettings } from '@minomarkt/shared/settings/points';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import type { DepositMode } from '@minomarkt/shared/values/order';

import { POINTS_MODULE } from '../../modules/points/index.ts';
import type { PointsService } from '../../modules/points/service.ts';
import { amountsOf, type CalculatedCart } from '../cart/apply-amounts.ts';
import type { ShopCart } from '../cart/read-cart.ts';

export interface PointsFacts extends CalculatedCart {
    readonly depositMode: DepositMode;
    readonly free: number;
    readonly settings: PointsSettings;
}

export async function readFreePoints(
    scope: MedusaContainer,
    { customer }: ShopCart,
): Promise<number> {
    if (customer === null) {
        return 0;
    }
    const { free } = await scope
        .resolve<PointsService>(POINTS_MODULE)
        .readBalance(customer.id);
    return free;
}

export function pointsOf(
    cart: ShopCart,
    { amounts, coupons, depositMode, free, settings }: PointsFacts,
): CartView['points'] {
    const { enabled, minimumPoints } = settings;
    if (!enabled) {
        return null;
    }
    const points = readPointsRules(settings);
    const atMost = amountsOf(
        { ...cart, notes: { ...cart.notes, pointsWanted: Math.max(0, free) } },
        coupons,
        { depositMode, points },
    );
    const maySpend =
        atMost.pointsSpent > 0 && atMost.pointsSpent >= minimumPoints;
    return {
        signedIn: cart.customer !== null,
        balance: free,
        spendable: maySpend ? atMost.pointsSpent : 0,
        spendableCents: maySpend ? atMost.total.pointsCents : 0,
        spent: amounts.pointsSpent,
        spentCents: amounts.total.pointsCents,
        earned: amounts.pointsEarned,
        earnedCents: worthOfPoints(
            amounts.pointsEarned,
            points.valueHundredths,
        ),
        needed: Math.max(0, minimumPoints - free),
        neededForCents: worthOfPoints(minimumPoints, points.valueHundredths),
    };
}
