import { describe, expect, it } from 'vitest';

import { calculateAmounts } from '../src/calculate-amounts.ts';
import { oppositeRows, subtractRows } from '../src/columns.ts';
import { sum } from '../src/divide.ts';
import { refundAmounts } from '../src/refund-amounts.ts';
import {
    cart,
    firstPackage,
    order,
    percentOff,
    pointsOff,
    randomCart,
} from './examples.ts';
import {
    afterRefund,
    ordered,
    paid,
    PATH_ORDER,
    refundOf,
} from './orders.ts';
import { makeRandom, times } from './random.ts';

const packaged = firstPackage();
const packageOrder = calculateAmounts(
    cart(packaged.lines, {
        packages: [packaged.copy],
        discountsAsAdded: [percentOff(1000, packaged.lines), pointsOff(50)],
    }),
);

describe('refund of pieces', () => {
    const lines = ordered(packageOrder);
    const points = { earned: 18, spent: 50 };
    const first = refundAmounts(
        refundOf(lines, {
            target: {
                what: 'lines',
                lines: [{ lineId: 'p1-mint', pieces: 1 }],
            },
            points,
        }),
    );

    it('gives back the share of every discount and the VAT', () => {
        expect(first.parts[0]?.rows).toEqual([
            {
                part: 'goods',
                vatRate: 900,
                grossCents: -295,
                packageCents: -30,
                couponCents: -30,
                pointsCents: -62,
                netCents: -173,
                baseCents: -158,
                vatCents: -15,
            },
        ]);
        expect(first.pointsTakenOff).toBe(2);
        expect(first.pointsGivenBack).toBe(5);
    });

    it('leaves exactly the rest for the next refund', () => {
        const rest = refundAmounts(
            refundOf(afterRefund(lines, first), { points }),
        );
        expect(rest.amountCents).toBe(1681);
        expect(rest.pointsTakenOff).toBe(16);
        expect(rest.pointsGivenBack).toBe(45);
        expect(subtractRows(first.rates, oppositeRows(rest.rates))).toEqual(
            packageOrder.rates,
        );
    });

    it('refuses more pieces than are left', () => {
        const target = {
            what: 'lines',
            lines: [{ lineId: 'p1-mint', pieces: 2 }],
        } as const;
        expect(() =>
            refundAmounts(
                refundOf(afterRefund(lines, first), {
                    target: { ...target, lines: [...target.lines] },
                }),
            ),
        ).toThrow(RangeError);
    });

    it('takes the deposit of the piece along', () => {
        const amounts = calculateAmounts(
            cart([order('beer', 6, { depositCents: 15 })], {
                depositMode: 'separate',
            }),
        );
        const refund = refundAmounts(
            refundOf(ordered(amounts), {
                target: {
                    what: 'lines',
                    lines: [{ lineId: 'beer', pieces: 2 }],
                },
            }),
        );
        expect(
            refund.rates.map(({ part, netCents }) => [part, netCents]),
        ).toEqual([
            ['goods', 740],
            ['deposit', 30],
        ]);
    });
});

describe('refund of pieces with fewer deposits left', () => {
    it('gives back the deposits that are left', () => {
        const amounts = calculateAmounts(
            cart([order('beer', 6, { depositCents: 15 })], {
                depositMode: 'separate',
            }),
        );
        const lines = ordered(amounts).map((line) =>
            line.part === 'deposit'
                ? {
                      ...line,
                      refundedPieces: 5,
                      refunded: {
                          ...line.refunded,
                          grossCents: 75,
                          netCents: 75,
                          baseCents: 75,
                      },
                  }
                : line,
        );
        const target = {
            what: 'lines' as const,
            lines: [{ lineId: 'beer', pieces: 2 }],
        };
        expect(refundAmounts(refundOf(lines, { target })).amountCents).toBe(
            755,
        );
    });
});

describe('refund of an amount', () => {
    it('divides it over the rates', () => {
        const lines = [order('soup'), order('beer')];
        const amounts = calculateAmounts(
            cart(lines, { discountsAsAdded: [percentOff(1000, lines)] }),
        );
        const refund = refundAmounts(
            refundOf(ordered(amounts), {
                target: { what: 'amount', amountCents: 300 },
                points: { earned: 8, spent: 0 },
            }),
        );
        expect(refund.rates).toMatchObject([
            { grossCents: 199, couponCents: 20, netCents: 179, vatCents: 15 },
            { grossCents: 134, couponCents: 13, netCents: 121, vatCents: 21 },
        ]);
        expect(refund.lines.map(({ pieces }) => pieces)).toEqual([0, 0]);
        expect(refund.pointsTakenOff).toBe(3);
    });

    it('refuses more than is left, and more than was paid', () => {
        const lines = ordered(PATH_ORDER);
        const target = { what: 'amount', amountCents: 2_501 } as const;
        expect(() => refundAmounts(refundOf(lines, { target }))).toThrow(
            RangeError,
        );
        expect(() =>
            refundAmounts(
                refundOf(lines, {
                    target: { what: 'amount', amountCents: 2_500 },
                    paymentsNewestFirst: [paid(2_499)],
                }),
            ),
        ).toThrow(RangeError);
    });
});

describe('refund without anything to pay back', () => {
    const lines = ordered(calculateAmounts(cart([order('gift')])));

    it('leaves the pieces as they are', () => {
        const refund = refundAmounts(refundOf(lines, { owedCents: 550 }));
        expect(refund.lines).toEqual([]);
        expect(refund.rates).toEqual([]);
        expect(refund.parts).toEqual([
            {
                paymentId: 'payment',
                purpose: 'difference',
                amountCents: 550,
                lines: [],
                rows: [],
            },
        ]);
    });
});

describe('what goes back first', () => {
    const lines = ordered(PATH_ORDER);

    it('pays an owed difference first, without rows', () => {
        const refund = refundAmounts(
            refundOf(lines, {
                target: { what: 'amount', amountCents: 800 },
                owedCents: 550,
            }),
        );
        expect(refund.owedDifferenceCents).toBe(550);
        expect(
            refund.parts.map(({ purpose, amountCents, rows }) => [
                purpose,
                amountCents,
                rows.length,
            ]),
        ).toEqual([
            ['difference', 550, 0],
            ['order', 250, 1],
        ]);
    });

    it('adds an owed difference to the pieces that were chosen', () => {
        const refund = refundAmounts(
            refundOf(lines, {
                target: {
                    what: 'lines',
                    lines: [{ lineId: 'soup', pieces: 1 }],
                },
                owedCents: 300,
            }),
        );
        expect(refund.amountCents).toBe(850);
        expect(refund.lines).toHaveLength(1);
    });

    it('divides over the payments, newest first', () => {
        const refund = refundAmounts(
            refundOf(lines, {
                paymentsNewestFirst: [paid(550, 'second'), paid(2500, 'first')],
            }),
        );
        expect(
            refund.parts.map(({ paymentId, amountCents }) => [
                paymentId,
                amountCents,
            ]),
        ).toEqual([
            ['second', 550],
            ['first', 1950],
        ]);
    });

    it('gives back no more than was paid when all goes back', () => {
        const refund = refundAmounts(
            refundOf(lines, { paymentsNewestFirst: [paid(1_000)] }),
        );
        expect(refund.amountCents).toBe(1_000);
    });
});

describe('any row of refunds', () => {
    it('adds up to the order, per rate and part', () => {
        const random = makeRandom(17);
        for (const _ of times(1_000, () => null)) {
            const amounts = calculateAmounts(randomCart(random));
            let lines = ordered(amounts);
            let booked = [...amounts.rates];

            for (const step of times(4, (index) => index)) {
                const open = lines.filter(
                    (line) => line.pieces > line.refundedPieces,
                );
                const chosen = open[random(0, Math.max(0, open.length - 1))];
                const netLeft = sum(
                    lines.map((line) => line.netCents - line.refunded.netCents),
                );
                const target =
                    step === 3
                        ? ({ what: 'all' } as const)
                        : random(0, 1) === 0 && netLeft > 0
                          ? ({
                                what: 'amount',
                                amountCents: random(1, netLeft),
                            } as const)
                          : chosen === undefined
                            ? null
                            : {
                                  what: 'lines' as const,
                                  lines: [{ lineId: chosen.lineId, pieces: 1 }],
                              };
                if (target === null) {
                    continue;
                }
                const refund = refundAmounts(
                    refundOf(lines, {
                        target,
                        paymentsNewestFirst: [
                            paid(random(0, 700), 'second'),
                            paid(1_000_000, 'first'),
                        ],
                    }),
                );
                for (const line of refund.lines) {
                    expect(line.netCents).toBeGreaterThanOrEqual(0);
                    expect(line.vatCents).toBeGreaterThanOrEqual(0);
                    expect(line.vatCents).toBeLessThanOrEqual(line.netCents);
                }
                const rows = refund.parts.flatMap((part) => part.rows);
                expect(oppositeRows(rows)).toEqual(
                    subtractRows(refund.rates, []),
                );
                booked = subtractRows([...booked, ...rows], []);
                lines = afterRefund(lines, refund);
                if (step === 3 && refund.amountCents > 0) {
                    expect(booked).toEqual([]);
                }
            }
            for (const { netCents, vatCents } of booked) {
                expect([netCents, vatCents]).toEqual([0, 0]);
            }
        }
    });
});
