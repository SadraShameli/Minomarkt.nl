import type { LineAmounts } from '@minomarkt/shared/shapes/amounts';
import { describe, expect, it } from 'vitest';

import {
    type AmountsInput,
    calculateAmounts,
} from '../src/calculate-amounts.ts';
import { changeAmounts } from '../src/change-amounts.ts';
import { oppositeRows } from '../src/columns.ts';
import { moveAmounts } from '../src/move-amounts.ts';
import {
    centsLeftOn,
    refundAmounts,
    shareOfLines,
    withChargedBack,
} from '../src/refund-amounts.ts';
import { returnedAmounts } from '../src/returned-amounts.ts';
import { amountOff, cart, order, percentOff, pointsOff } from './examples.ts';
import {
    afterChange,
    afterRefund,
    ledger,
    ordered,
    PATH_ORDER,
    refundOf,
} from './orders.ts';
import { checkReturnedOrder } from './random-orders.ts';
import { makeRandom, times } from './random.ts';

const soup = (pieces: number) => order('soup', pieces, { lineId: 'soup' });
const wine = order('wine', 1, { lineId: 'wine' });

function takenBack(
    lines: ReturnType<typeof ordered>,
    amountCents: number,
): LineAmounts[] {
    return shareOfLines(lines, amountCents).map((share) => ({
        ...share,
        pieces: 0,
    }));
}

function owedIn(before: AmountsInput, after: AmountsInput, partAtBank: number) {
    const sold = calculateAmounts(before);
    const { packages, total } = sold;
    const lines = ordered(sold, before.lines);
    const shares = takenBack(lines, Math.round(total.netCents * partAtBank));
    const change = changeAmounts({
        lines: withChargedBack(lines, shares),
        newOrder: after,
        packages,
    });
    const changed = afterChange(lines, change.amounts, [
        ...before.lines,
        ...after.lines,
    ]);
    const { changeRows } = returnedAmounts({
        lines: changed,
        shares,
        stillAtBank: [],
    });
    const back = changeRows.reduce((sum, { netCents }) => sum - netCents, 0);
    return {
        exactCents:
            0 -
            changeAmounts({ lines, newOrder: after, packages }).differenceCents,
        owedCents: back - change.differenceCents,
        totalCents: change.amounts.total.netCents,
    };
}

function withPackage(...pieces: [dishId: 'grill' | 'soup', pieces: number][]) {
    return cart(
        pieces.map(([dishId, count]) =>
            order(dishId, count, { lineId: dishId, packageKey: 'p1' }),
        ),
        {
            packages: [
                {
                    key: 'p1',
                    price: { rule: 'percent', percentHundredths: 1000 },
                    items: [
                        { dishId: 'grill', pieces: 1 },
                        { dishId: 'soup', pieces: 2 },
                    ],
                },
            ],
        },
    );
}

const FIVE_OFF = { discountsAsAdded: [amountOff(500)] };
const WITH_POINTS = { discountsAsAdded: [pointsOff(100)] };

function tenOff(...lines: Parameters<typeof cart>[0]) {
    return cart(lines, { discountsAsAdded: [percentOff(1000, lines)] });
}

describe('what an order owes after the bank gave money back', () => {
    it.each([
        [
            'two soups of a package with 10% off',
            withPackage(['grill', 1], ['soup', 2]),
            withPackage(['grill', 1]),
            865,
        ],
        [
            'a soup of an order with five euros off',
            cart([soup(1), wine], FIVE_OFF),
            cart([wine], FIVE_OFF),
            550,
        ],
        [
            'a soup of an order with points',
            cart([soup(1), wine], WITH_POINTS),
            cart([wine], WITH_POINTS),
            550,
        ],
        [
            'one of two soups with 10% off',
            tenOff(soup(2), wine),
            tenOff(soup(1), wine),
            495,
        ],
        ['a dish without a discount', cart([soup(1), wine]), cart([wine]), 550],
        ['nothing', cart([soup(1), wine]), cart([soup(1), wine]), 0],
    ])('is exact for %s', (_name, before, after, cents) => {
        for (const partAtBank of [0.25, 0.5, 0.75, 1]) {
            const { exactCents, owedCents, totalCents } = owedIn(
                before,
                after,
                partAtBank,
            );
            expect(owedCents).toBe(cents);
            expect(exactCents).toBe(cents);
            expect(totalCents).toBe(
                calculateAmounts(before).total.netCents - cents,
            );
        }
    });

    it('is nothing for a dish that was refunded whole meanwhile', () => {
        const input = cart([soup(1), wine]);
        const lines = ordered(calculateAmounts(input), input.lines);
        const shares = takenBack(lines, 1899);
        const refund = refundAmounts(
            refundOf(withChargedBack(lines, shares), {
                target: {
                    what: 'lines',
                    lines: [{ lineId: 'soup', pieces: 1 }],
                },
            }),
        );
        expect(refund.amountCents).toBe(550);
        const after = afterRefund(lines, refund);
        const { changeRows } = returnedAmounts({
            lines: after,
            shares,
            stillAtBank: [],
        });
        expect(changeRows).toEqual([]);
        expect(centsLeftOn(after)).toBe(1899);
    });

    it('known limit: a refund and then a change while the bank has it', () => {
        const grill = order('grill', 1, { lineId: 'grill' });
        const beer = order('beer', 1, { lineId: 'beer' });
        const input = cart([grill, beer, wine]);
        const lines = ordered(calculateAmounts(input), input.lines);
        const shares = takenBack(lines, 3000);
        const atBank = withChargedBack(lines, shares);
        const refund = refundAmounts(
            refundOf(atBank, {
                target: {
                    what: 'lines',
                    lines: [{ lineId: 'beer', pieces: 1 }],
                },
            }),
        );
        const refunded = afterRefund(atBank, refund);
        const change = changeAmounts({
            lines: refunded,
            newOrder: cart([beer, wine]),
            packages: [],
        });
        const { changeRows } = returnedAmounts({
            lines: afterChange(refunded, change.amounts, input.lines),
            shares,
            stillAtBank: [],
        });
        const back = changeRows.reduce((sum, row) => sum - row.netCents, 0);
        expect(refund.amountCents).toBe(370);
        expect(370 - change.differenceCents + back).toBe(1490);
    });

    it.each([
        [1000, 82, 91],
        [2500, 206, 227],
    ])(
        'sells the %i cents of the bank at the rate of today',
        (amountCents, oldVatCents, newVatCents) => {
            const lines = ordered(PATH_ORDER);
            const shares = takenBack(lines, amountCents);
            const moved = moveAmounts({
                atBank: shares,
                lines: withChargedBack(lines, shares),
                newVatRates: new Map(
                    lines.map(({ lineId }) => [lineId, 1000] as const),
                ),
                rows: [
                    ...ledger('sale', 'order', PATH_ORDER.rates),
                    ...ledger('chargeback', 'bank', oppositeRows(shares)),
                ],
            });
            expect(moved.lines).toMatchObject([
                { netCents: 1950, vatCents: 177 },
                { netCents: 550, vatCents: 50 },
            ]);
            expect(
                returnedAmounts({
                    lines: moved.lines,
                    shares,
                    stillAtBank: [],
                }),
            ).toMatchObject({
                changeRows: [],
                reversedRows: [
                    {
                        netCents: -amountCents,
                        vatCents: -oldVatCents,
                        vatRate: 900,
                    },
                ],
                saleRows: [
                    {
                        netCents: amountCents,
                        vatCents: newVatCents,
                        vatRate: 1000,
                    },
                ],
            });
        },
    );

    it('is to the cent what the same changes give without a bank', () => {
        const random = makeRandom(27);
        for (const _ of times(1000, () => null)) {
            checkReturnedOrder(random);
        }
    });
});
