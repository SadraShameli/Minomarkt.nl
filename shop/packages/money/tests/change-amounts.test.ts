import type { Amounts, RateAmounts } from '@minomarkt/shared/shapes/amounts';
import { describe, expect, it } from 'vitest';

import {
    type AmountsLine,
    calculateAmounts,
} from '../src/calculate-amounts.ts';
import { changeAmounts, openRows } from '../src/change-amounts.ts';
import { oppositeRows, subtractRows, sumColumns } from '../src/columns.ts';
import { type OrderedLine, refundAmounts } from '../src/refund-amounts.ts';
import {
    amountOff,
    cart,
    firstPackage,
    order,
    percentOff,
    randomCart,
    RULES,
} from './examples.ts';
import {
    afterRefund,
    ledger,
    ordered,
    PATH_DISH,
    PATH_ORDER,
    pathAmounts,
    refundOf,
} from './orders.ts';
import { makeRandom, times } from './random.ts';

function change(lines: readonly OrderedLine[], newAmounts: Amounts) {
    return changeAmounts({ lines, newAmounts, points: RULES });
}

function netAndVat(rows: readonly RateAmounts[]) {
    return rows.map(({ netCents, vatCents }) => [netCents, vatCents]);
}

const withTenPercent = (lines: AmountsLine[]) =>
    calculateAmounts(
        cart(lines, { discountsAsAdded: [percentOff(1000, lines)] }),
    );

describe('changeAmounts', () => {
    it('takes the saving off a package that is broken', () => {
        const { lines, copy } = firstPackage();
        const calculate = (left: AmountsLine[]) =>
            calculateAmounts(
                cart(left, {
                    packages: [copy],
                    discountsAsAdded: [percentOff(1000, left)],
                }),
            );
        const { rows, differenceCents, amounts } = change(
            ordered(calculate(lines)),
            calculate(lines.filter(({ dishId }) => dishId !== 'toast')),
        );
        expect(rows).toEqual([
            {
                part: 'goods',
                vatRate: 900,
                grossCents: -795,
                packageCents: -263,
                couponCents: -80,
                pointsCents: 0,
                netCents: -452,
                baseCents: -416,
                vatCents: -36,
            },
        ]);
        expect(differenceCents).toBe(-452);
        expect(amounts.pointsEarned).toBe(16);
    });

    it('writes no row for a rate that stays equal', () => {
        const lines = [order('soup', 2), order('fries'), order('mint')];
        const { rows, amounts } = change(
            ordered(withTenPercent(lines)),
            withTenPercent([...lines, order('wine')]),
        );
        expect(rows).toEqual([
            {
                part: 'goods',
                vatRate: 2100,
                grossCents: 1899,
                packageCents: 0,
                couponCents: 190,
                pointsCents: 0,
                netCents: 1709,
                baseCents: 1412,
                vatCents: 297,
            },
        ]);
        expect(amounts.total.netCents).toBe(3264);
    });

    it('path 14: a cheaper order that is refunded ends at zero', () => {
        const { amounts, rows } = change(
            ordered(PATH_ORDER),
            pathAmounts(PATH_DISH),
        );
        expect(netAndVat(rows)).toEqual([[-550, -45]]);

        const refund = refundAmounts(
            refundOf(ordered(amounts), { owedCents: 550 }),
        );
        expect(
            refund.parts.map(({ purpose, amountCents }) => [
                purpose,
                amountCents,
            ]),
        ).toEqual([
            ['difference', 550],
            ['order', 1950],
        ]);
        expect(
            subtractRows(
                PATH_ORDER.rates,
                oppositeRows([
                    ...rows,
                    ...refund.parts.flatMap((part) => part.rows),
                ]),
            ),
        ).toEqual([]);
    });

    it('path 46: a refunded piece stays, and a new one is added', () => {
        const lines = ordered(PATH_ORDER);
        const refunded = afterRefund(
            lines,
            refundAmounts(
                refundOf(lines, {
                    target: {
                        what: 'lines',
                        lines: [{ lineId: 'soup', pieces: 1 }],
                    },
                }),
            ),
        );
        expect(() => change(refunded, pathAmounts(PATH_DISH))).toThrow(
            RangeError,
        );
        const { rows } = change(
            refunded,
            pathAmounts(PATH_DISH, order('soup', 2)),
        );
        expect(netAndVat(rows)).toEqual([[550, 46]]);
    });

    it('removes a dish of which only the deposit was refunded', () => {
        const separate = (...lines: AmountsLine[]) =>
            calculateAmounts(cart(lines, { depositMode: 'separate' }));
        const beer = order('beer', 1, { depositCents: 15 });
        const old = ordered(separate(beer, order('soup')));
        const refund = refundAmounts(
            refundOf(old, { target: { what: 'amount', amountCents: 930 } }),
        );
        const { amounts, differenceCents } = change(
            afterRefund(old, refund),
            separate(order('soup')),
        );
        expect(differenceCents).toBe(-2);
        expect(
            amounts.lines
                .filter(({ lineId }) => lineId === 'beer')
                .map(({ part, pieces, netCents }) => [part, pieces, netCents]),
        ).toEqual([
            ['goods', 0, 368],
            ['deposit', 1, 15],
        ]);
    });

    it('path 47: a removed dish gives back only what was left', () => {
        const lines = ordered(PATH_ORDER);
        const refund = refundAmounts(
            refundOf(lines, { target: { what: 'amount', amountCents: 300 } }),
        );
        expect(refund.lines.map(({ netCents }) => netCents)).toEqual([234, 66]);
        expect(netAndVat(refund.rates)).toEqual([[300, 24]]);

        const refunded = afterRefund(lines, refund);
        const { rows, amounts } = change(refunded, pathAmounts(order('soup')));
        expect(netAndVat(rows)).toEqual([[-1716, -142]]);
        expect(amounts.total.netCents).toBe(784);

        const last = refundAmounts(
            refundOf(
                amounts.lines.map((line) => {
                    const old = refunded.find(
                        ({ lineId }) => lineId === line.lineId,
                    );
                    return {
                        ...line,
                        refundedPieces: old?.refundedPieces ?? 0,
                        refunded: old?.refunded ?? sumColumns([]),
                    };
                }),
            ),
        );
        expect(netAndVat(last.rates)).toEqual([[484, 40]]);
    });
});

describe('openRows', () => {
    const sale = ledger('sale', 'order', PATH_ORDER.rates);
    const more = ledger(
        'change',
        'more',
        change(
            ordered(PATH_ORDER),
            pathAmounts(PATH_DISH, order('soup', 2)),
        ).rows,
    );

    it('path 13: takes back an unpaid difference, twice when needed', () => {
        const reversed = openRows([...sale, ...more], 550);
        expect(netAndVat(reversed)).toEqual([[-550, -46]]);

        const history = [
            ...sale,
            ...more,
            ...ledger('reversed', 'step', reversed),
        ];
        expect(openRows(history, 0)).toEqual([]);

        const soldAgain = ledger('sale', 'pickup', oppositeRows(reversed));
        expect(openRows([...history, ...soldAgain], 550)).toEqual(reversed);
    });

    it('takes back a whole order that was never paid', () => {
        expect(openRows(sale, 2_500)).toEqual(oppositeRows(PATH_ORDER.rates));
        const cheaper = ledger(
            'change',
            'less',
            change(ordered(PATH_ORDER), pathAmounts(PATH_DISH)).rows,
        );
        expect(netAndVat(openRows([...sale, ...cheaper], 1_950))).toEqual([
            [-1950, -161],
        ]);
    });

    it('takes back an order without anything to pay', () => {
        const free = calculateAmounts(
            cart([order('soup')], { discountsAsAdded: [amountOff(1_000)] }),
        );
        expect(openRows(ledger('sale', 'order', free.rates), 0)).toEqual(
            oppositeRows(free.rates),
        );
    });

    it('divides the last one over its rates', () => {
        const wine = ledger(
            'change',
            'wine',
            pathAmounts(order('wine'), order('soup')).rates,
        );
        const rows = openRows([...sale, ...wine], 1_000);
        expect(rows.map(({ netCents }) => netCents)).toEqual([-225, -775]);
    });

    it('refuses more than was sold', () => {
        const refund = ledger('refund', 'one', oppositeRows(PATH_ORDER.rates));
        expect(() => openRows([...sale, ...refund], 3_000)).toThrow(RangeError);
    });
});

describe('any change after a refund', () => {
    it('ends at zero when the rest is refunded', () => {
        const random = makeRandom(18);
        for (const _ of times(1_000, () => null)) {
            const input = randomCart(random);
            const old = calculateAmounts(input);
            if (old.total.netCents === 0) {
                continue;
            }
            const lines = ordered(old);
            const first = refundAmounts(
                refundOf(lines, {
                    target: {
                        what: 'amount',
                        amountCents: random(1, old.total.netCents),
                    },
                }),
            );
            const refunded = afterRefund(lines, first);
            const { amounts, rows } = change(
                refunded,
                calculateAmounts({
                    ...input,
                    lines: [
                        ...input.lines.map((line) => ({
                            ...line,
                            pieces: line.pieces + random(0, 2),
                        })),
                        order('soup', 1, { lineId: 'new' }),
                    ],
                }),
            );
            const changed = amounts.lines.map((line) => {
                const before = refunded.find(
                    ({ lineId, part }) =>
                        lineId === line.lineId && part === line.part,
                );
                return {
                    ...line,
                    refundedPieces: before?.refundedPieces ?? 0,
                    refunded: before?.refunded ?? sumColumns([]),
                };
            });
            const last = refundAmounts(refundOf(changed));

            const booked = subtractRows(
                [...old.rates, ...rows],
                [...first.rates, ...last.rates],
            );
            for (const { netCents, vatCents } of booked) {
                expect([netCents, vatCents]).toEqual([0, 0]);
            }
            if (last.amountCents > 0) {
                expect(booked).toEqual([]);
            }
        }
    });
});
