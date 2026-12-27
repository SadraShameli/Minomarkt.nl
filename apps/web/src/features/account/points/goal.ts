import { readPointsRules, worthOfPoints } from '@minomarkt/money';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import type { PointsForSite } from '@minomarkt/shared/shapes/site-settings';
import { PointsMaximum } from '@minomarkt/shared/values/order';

const SLICES = 10;

export interface PointsGoal {
    readonly missing: number;
    readonly reached: number;
    readonly rewardCents: Cents;
    readonly slices: number;
    readonly target: number;
}

export function isRedeemable({
    enabled,
    maximumKind,
    maximumValue,
    pointValueHundredths,
}: PointsForSite): boolean {
    return (
        enabled &&
        pointValueHundredths > 0 &&
        (maximumKind === PointsMaximum.None || maximumValue > 0)
    );
}

export function worthCents(points: number, settings: PointsForSite): Cents {
    return worthOfPoints(
        Math.max(0, points),
        readPointsRules(settings).valueHundredths,
    );
}

export function discountCents(points: number, settings: PointsForSite): Cents {
    const { maximum } = readPointsRules(settings);
    const worth = worthCents(points, settings);
    switch (maximum.kind) {
        case PointsMaximum.None: {
            return worth;
        }
        case PointsMaximum.Fixed: {
            return Math.min(worth, maximum.amountCents);
        }
        case PointsMaximum.Percent: {
            return 0;
        }
    }
}

function slicesOf(balance: number, target: number): number {
    if (balance <= 0) {
        return 0;
    }
    return balance >= target
        ? SLICES
        : Math.max(1, Math.floor((balance * SLICES) / target));
}

export function pointsGoal(
    balance: number,
    settings: PointsForSite,
): PointsGoal {
    const target = isRedeemable(settings) ? settings.minimumPoints : 0;
    return {
        missing: Math.max(0, target - balance),
        reached: Math.min(Math.max(0, balance), target),
        rewardCents: discountCents(target, settings),
        slices: slicesOf(balance, target),
        target,
    };
}
