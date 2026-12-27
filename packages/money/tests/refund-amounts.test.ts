import { describe, expect, it } from 'vitest';

import { calculateAmounts } from '../src/calculate-amounts.ts';
import { oppositeRows, subtractRows, sumPerRate } from '../src/columns.ts';
import { sum } from '../src/divide.ts';
import {
    centsOfPieces,
    refundAmounts,
    shareOfLines,
} from '../src/refund-amounts.ts';
import {
    cart,
    firstPackage,
    order,
    percentOff,
    pointsOff,
    randomCart,
} from './examples.ts';
import {
    afterChargeback,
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
    const first = refundAmounts(
        refundOf(lines, {
            target: {
                what: 'lines',
                lines: [{ lineId: 'p1-mint', pieces: 1 }],
            },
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
    });

    it('leaves exactly the rest for the next refund', () => {
        const rest = refundAmounts(refundOf(afterRefund(lines, first)));
        expect(rest.amountCents).toBe(1681);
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
            }),
        );
        expect(refund.rates).toMatchObject([
            { grossCents: 199, couponCents: 20, netCents: 179, vatCents: 15 },
            { grossCents: 134, couponCents: 13, netCents: 121, vatCents: 21 },
        ]);
        expect(refund.lines.map(({ pieces }) => pieces)).toEqual([0, 0]);
    });

    it('gives the same share without a payment', () => {
        const lines = ordered(PATH_ORDER);
        const target = { what: 'amount', amountCents: 300 } as const;
        expect(shareOfLines(lines, 300)).toEqual(
            refundAmounts(refundOf(lines, { target })).lines,
        );
        expect(shareOfLines(lines, 0)).toEqual([]);
    });

    it('refuses more than is left, and more than was paid', () => {
        const lines = ordered(PATH_ORDER);
        const target = { what: 'amount', amountCents: 2501 } as const;
        expect(() => refundAmounts(refundOf(lines, { target }))).toThrow(
            RangeError,
        );
        expect(() =>
            refundAmounts(
                refundOf(lines, {
                    target: { what: 'amount', amountCents: 2500 },
                    paymentsNewestFirst: [paid(2499)],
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
            refundOf(lines, { paymentsNewestFirst: [paid(1000)] }),
        );
        expect(refund.amountCents).toBe(1000);
    });
});

describe('the price of the next piece', () => {
    it('is what a refund of that piece pays', () => {
        const kebabs = [order('grill', 3, { dishCents: 995 })];
        let lines = ordered(
            calculateAmounts(
                cart(kebabs, { discountsAsAdded: [percentOff(1000, kebabs)] }),
            ),
        );
        const prices = times(3, () => {
            const cents = centsOfPieces(lines, 'grill', 1);
            const refund = refundAmounts(
                refundOf(lines, {
                    target: {
                        what: 'lines',
                        lines: [{ lineId: 'grill', pieces: 1 }],
                    },
                }),
            );
            expect(refund.amountCents).toBe(cents);
            lines = afterRefund(lines, refund);
            return cents;
        });
        expect(prices).toEqual([896, 895, 896]);
    });
});

describe('a refund that is tried again', () => {
    const dinner = calculateAmounts(
        cart([order('grill', 2, { dishCents: 1500 }), order('beer')]),
    );
    const lines = ordered(dinner);
    const first = refundAmounts(
        refundOf(lines, {
            target: { what: 'lines', lines: [{ lineId: 'beer', pieces: 1 }] },
        }),
    );
    const again = (amountCents: number, from = lines) =>
        refundAmounts(
            refundOf(from, {
                target: { what: 'amount', amountCents },
                triedLines: first.lines,
            }),
        );

    it('books the same dish and the same VAT', () => {
        expect(again(370).lines).toEqual(first.lines);
        expect(again(370).lines).toMatchObject([
            { lineId: 'beer', pieces: 1, vatRate: 2100, vatCents: 64 },
        ]);
    });

    it('divides a smaller amount over those dishes only', () => {
        expect(again(200).lines).toMatchObject([
            { lineId: 'beer', pieces: 0, netCents: 200, vatCents: 35 },
        ]);
    });

    it('takes from the other dishes what does not fit any more', () => {
        const since = afterRefund(lines, again(200));
        expect(again(370, since).lines).toMatchObject([
            { lineId: 'beer', pieces: 1, netCents: 170, vatCents: 29 },
            { lineId: 'grill', pieces: 0, netCents: 200, vatCents: 17 },
        ]);
    });

    it('takes the VAT of a dish that got another rate', () => {
        const moved = lines.map((line) =>
            line.lineId === 'beer'
                ? { ...line, vatRate: 900, vatCents: 31, baseCents: 339 }
                : line,
        );
        expect(again(370, moved).rates).toMatchObject([
            { vatRate: 900, netCents: 370, vatCents: 31 },
        ]);
    });
});

describe('a refund after a chargeback', () => {
    const amounts = calculateAmounts(cart([order('grill'), order('beer')]));
    const lines = ordered(amounts);
    const back = shareOfLines(lines, 1245).map((line) => ({
        ...line,
        pieces: 0,
    }));
    const afterBank = afterChargeback(lines, back);
    const target = {
        what: 'lines' as const,
        lines: [{ lineId: 'beer', pieces: 1 }],
    };

    it('pays the whole dish and ends every rate at zero', () => {
        expect(back.map(({ netCents }) => netCents)).toEqual([960, 285]);
        const refund = refundAmounts(
            refundOf(afterBank, {
                target,
                paymentsNewestFirst: [paid(370, 'second'), paid(0, 'first')],
            }),
        );
        expect(refund.amountCents).toBe(370);
        expect(refund.lines).toMatchObject([
            { lineId: 'beer', pieces: 1, netCents: 85, vatCents: 15 },
            { lineId: 'grill', pieces: 0, netCents: 285, vatCents: 24 },
        ]);
        expect(
            subtractRows(
                [...amounts.rates, ...refund.parts.flatMap(({ rows }) => rows)],
                sumPerRate(back),
            ),
        ).toEqual([]);
    });

    it('takes no coupon of a dish that the bank already took', () => {
        const [soup] = ordered(
            calculateAmounts(cart([order('soup', 5, { lineId: 'soup' })])),
        );
        if (soup === undefined) {
            throw new Error('There is no soup');
        }
        const noDiscounts = { packageCents: 0, pointsCents: 0 };
        const line = {
            ...soup,
            ...noDiscounts,
            grossCents: 2955,
            couponCents: 1069,
            netCents: 1886,
            baseCents: 1730,
            vatCents: 156,
            coupons: [
                { code: 'per-product', cents: 405 },
                { code: 'percent', cents: 611 },
                { code: 'amount', cents: 53 },
            ],
            refunded: {
                ...noDiscounts,
                grossCents: 548,
                couponCents: 201,
                netCents: 347,
                baseCents: 319,
                vatCents: 28,
            },
            refundedCoupons: [
                { code: 'per-product', cents: 75 },
                { code: 'percent', cents: 113 },
                { code: 'amount', cents: 13 },
            ],
            chargedBack: {
                ...noDiscounts,
                grossCents: 1805,
                couponCents: 661,
                netCents: 1144,
                baseCents: 1049,
                vatCents: 95,
                coupons: [
                    { code: 'per-product', cents: 247 },
                    { code: 'percent', cents: 374 },
                    { code: 'amount', cents: 40 },
                ],
            },
        };
        const refund = refundAmounts(
            refundOf([line], {
                target: { ...target, lines: [{ lineId: 'soup', pieces: 1 }] },
            }),
        );
        expect(refund.amountCents).toBe(307);
        expect(refund.lines[0]).toMatchObject({
            pieces: 1,
            coupons: [
                { code: 'per-product', cents: 65 },
                { code: 'percent', cents: 96 },
            ],
        });
    });

    it('refuses a dish that costs more than the bank left', () => {
        const grill = {
            ...target,
            lines: [{ lineId: 'grill', pieces: 1 }],
        };
        expect(() =>
            refundAmounts(refundOf(afterBank, { target: grill })),
        ).toThrow(RangeError);
    });

    it('loses no cent over two chargebacks', () => {
        const small = calculateAmounts(
            cart([
                order('grill', 1, { dishCents: 300 }),
                order('beer', 1, { dishCents: 300 }),
            ]),
        );
        const first = shareOfLines(ordered(small), 305);
        const second = shareOfLines(
            afterChargeback(ordered(small), first),
            295,
        );
        expect(subtractRows(small.rates, [...first, ...second])).toEqual([]);
    });
});

describe('any row of refunds', () => {
    it('adds up to the order, per rate and part', () => {
        const random = makeRandom(17);
        for (const _ of times(1000, () => null)) {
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
