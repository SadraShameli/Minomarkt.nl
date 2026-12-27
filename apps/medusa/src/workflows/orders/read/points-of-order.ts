import type { OrderView } from '@minomarkt/shared/shapes/order';
import { PointsKind, PointsState } from '@minomarkt/shared/values/order';

import { PointsCause } from '~/modules/points/service';
import type { PointsRow } from '~/workflows/staff-orders/read/order-facts';

type PointsOfOrder = NonNullable<OrderView['points']>;

function totalOf(entries: readonly PointsRow[]): number {
    return entries.reduce((sum, { points }) => sum + points, 0);
}

export function pointsOfOrder(
    oldestFirst: readonly PointsRow[],
): PointsOfOrder {
    const counting = oldestFirst.filter(
        ({ state }) => state !== PointsState.Void,
    );
    const lastSpent = counting.findLastIndex(
        ({ kind }) => kind === PointsKind.Redeemed,
    );
    const ofKind = (kind: PointsKind): PointsRow[] =>
        counting.filter((entry) => entry.kind === kind);
    const restored = ofKind(PointsKind.Restored);
    const spentAgain = restored.filter(
        (entry) => counting.indexOf(entry) < lastSpent,
    );
    const earned = ofKind(PointsKind.Earned);
    const reversed = ofKind(PointsKind.Reversed);
    const steppedBack = reversed.filter(
        ({ cause }) => cause === PointsCause.StepBack,
    );
    const isPending = ({ state }: PointsRow): boolean =>
        state === PointsState.Pending;
    return {
        spent: Math.max(
            0,
            -totalOf(ofKind(PointsKind.Redeemed)) - totalOf(spentAgain),
        ),
        expected: totalOf(earned.filter(isPending)),
        earned: Math.max(
            0,
            totalOf(earned.filter((entry) => !isPending(entry))) +
                totalOf(steppedBack),
        ),
        givenBack: totalOf(restored) - totalOf(spentAgain),
        takenOff: Math.abs(totalOf(reversed) - totalOf(steppedBack)),
    };
}
