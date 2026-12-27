import type { RefundTarget } from '@minomarkt/shared/shapes/refund';
import { describe, expect, it } from 'vitest';

import {
    type AmountsLine,
    calculateAmounts,
} from '../src/calculate-amounts.ts';
import { isExactChange } from '../src/exact-change.ts';
import {
    refundAmounts,
    shareOfLines,
    withChargedBack,
} from '../src/refund-amounts.ts';
import { cart, order } from './examples.ts';
import { afterRefund, ordered, refundOf } from './orders.ts';
import { checkRefundedOrder } from './random-orders.ts';
import { makeRandom, times } from './random.ts';

const grill = order('grill', 1, { lineId: 'grill' });
const beer = order('beer', 1, { lineId: 'beer' });
const wine = order('wine', 1, { lineId: 'wine' });
const fries = order('fries', 1, { lineId: 'fries' });

const BEER: RefundTarget = {
    what: 'lines',
    lines: [{ lineId: 'beer', pieces: 1 }],
};
const THREE_EUROS: RefundTarget = { what: 'amount', amountCents: 300 };

function isExact(
    after: AmountsLine[],
    bankCents: number,
    target = BEER,
    isChangedSince = false,
): boolean {
    const input = cart([grill, beer, wine]);
    const placed = ordered(calculateAmounts(input), input.lines);
    const shares = shareOfLines(placed, bankCents).map((share) => ({
        ...share,
        pieces: 0,
    }));
    const lines = withChargedBack(placed, shares);
    const refund = refundAmounts(refundOf(lines, { target }));
    return isExactChange(
        {
            lines: afterRefund(lines, refund),
            newOrder: cart(after),
            packages: [],
        },
        { isChangedSince, refunds: [refund.lines] },
    );
}

describe('a change after a refund while the bank had the money', () => {
    it('is refused for another dish that paid a part of the refund', () => {
        expect(isExact([beer, wine], 3000)).toBe(false);
        expect(isExact([beer, wine], 1000)).toBe(false);
    });

    it('goes on when the amount stays right', () => {
        expect(isExact([grill, beer, wine, fries], 3000)).toBe(true);
        expect(isExact([grill, beer, wine], 3000)).toBe(true);
        expect(isExact([beer, wine], 0)).toBe(true);
    });

    it('goes on after a refund of an amount that was divided the same', () => {
        expect(isExact([grill, beer, wine, fries], 1000, THREE_EUROS)).toBe(
            true,
        );
    });

    it('is refused once the order was changed after that refund', () => {
        expect(isExact([grill, beer, wine, fries], 3000, BEER, true)).toBe(
            false,
        );
    });

    it('is to the cent when it is allowed, and is not always refused', () => {
        const random = makeRandom(9);
        const refused = times(1000, () => checkRefundedOrder(random)).reduce(
            (sum, count) => sum + count,
            0,
        );
        expect(refused).toBeGreaterThan(0);
        expect(refused).toBeLessThan(1000);
    });
});
