import type { Amounts, RateAmounts } from '@minomarkt/shared/shapes/amounts';
import { describe, expect, it } from 'vitest';

import {
    type AmountsInput,
    type AmountsLine,
    calculateAmounts,
} from '../src/calculate-amounts.ts';
import {
    changeAmounts,
    type ChangedLine,
    openRows,
} from '../src/change-amounts.ts';
import { oppositeRows, subtractRows } from '../src/columns.ts';
import { refundAmounts, shareOfLines } from '../src/refund-amounts.ts';
import {
    amountOff,
    cart,
    firstPackage,
    order,
    percentOff,
    pointsOff,
    randomCart,
    RULES,
} from './examples.ts';
import {
    afterChange,
    afterChargeback,
    afterRefund,
    ledger,
    ordered,
    PATH_DISH,
    PATH_ORDER,
    pathAmounts,
    refundOf,
} from './orders.ts';
import { checkRandomOrder } from './random-orders.ts';
import { makeRandom, times } from './random.ts';

function change(
    lines: readonly ChangedLine[],
    newOrder: AmountsInput,
    packages: Amounts['packages'] = [],
) {
    return changeAmounts({ lines, newOrder, packages });
}

function netAndVat(rows: readonly RateAmounts[]) {
    return rows.map(({ netCents, vatCents }) => [netCents, vatCents]);
}

function refundPieces(
    lines: readonly ChangedLine[],
    lineId: string,
    pieces = 1,
) {
    const refund = refundAmounts(
        refundOf(lines, {
            target: { what: 'lines', lines: [{ lineId, pieces }] },
        }),
    );
    return { refund, lines: afterRefund(lines, refund) };
}

const withTenPercent = (lines: AmountsLine[]) =>
    cart(lines, { discountsAsAdded: [percentOff(1000, lines)] });

describe('changeAmounts', () => {
    it('takes the saving off a package that is broken', () => {
        const { lines, copy } = firstPackage();
        const made = (left: AmountsLine[]) => ({
            ...withTenPercent(left),
            packages: [copy],
        });
        const old = calculateAmounts(made(lines));
        const { rows, differenceCents, amounts } = change(
            ordered(old, lines),
            made(lines.filter(({ dishId }) => dishId !== 'toast')),
            old.packages,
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
            ordered(calculateAmounts(withTenPercent(lines))),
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

    it('equals a new cart when nothing was refunded', () => {
        const random = makeRandom(20);
        for (const _ of times(500, () => null)) {
            const input = randomCart(random);
            const before = calculateAmounts(input);
            expect(change(ordered(before, input.lines), input).amounts).toEqual(
                before,
            );
        }
    });

    it('path 14: a cheaper order that is refunded ends at zero', () => {
        const { amounts, rows } = change(
            ordered(PATH_ORDER),
            cart([PATH_DISH]),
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
        const { lines } = refundPieces(ordered(PATH_ORDER), 'soup');
        expect(() => change(lines, cart([PATH_DISH]))).toThrow(RangeError);
        const { rows } = change(lines, cart([PATH_DISH, order('soup', 2)]));
        expect(netAndVat(rows)).toEqual([[550, 45]]);
    });

    it('removes a dish of which only the deposit was refunded', () => {
        const separate = (...lines: AmountsLine[]) =>
            cart(lines, { depositMode: 'separate' });
        const beer = order('beer', 1, { depositCents: 15 });
        const old = ordered(calculateAmounts(separate(beer, order('soup'))));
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
        const { rows, amounts } = change(refunded, cart([order('soup')]));
        expect(netAndVat(rows)).toEqual([[-1716, -142]]);
        expect(amounts.total.netCents).toBe(784);

        const last = refundAmounts(refundOf(afterChange(refunded, amounts)));
        expect(netAndVat(last.rates)).toEqual([[484, 40]]);
    });
});

describe('a change after a refund', () => {
    it('leaves the refunded piece as it was booked', () => {
        const { lines, copy } = firstPackage();
        const packages = [copy];
        const old = calculateAmounts(cart(lines, { packages }));
        const { refund, lines: refunded } = refundPieces(
            ordered(old, lines),
            'p1-mint',
        );
        expect(refund.amountCents).toBe(265);

        const { amounts, differenceCents } = change(
            refunded,
            cart(
                lines.filter(({ dishId }) => dishId !== 'toast'),
                { packages },
            ),
            old.packages,
        );
        expect(
            amounts.lines.map(({ netCents, packageCents }) => [
                netCents,
                packageCents,
            ]),
        ).toEqual([
            [1245, 0],
            [560, 30],
        ]);
        expect(amounts.packages).toEqual([{ key: 'p1', savingCents: 30 }]);
        expect(differenceCents).toBe(-562);

        const last = refundAmounts(refundOf(afterChange(refunded, amounts)));
        expect(last.amountCents).toBe(1540);
        expect(last.rates[0]?.packageCents).toBe(0);
    });

    it('keeps the booked saving when only a dish is added', () => {
        const { lines, copy } = firstPackage();
        const packages = [copy];
        const old = calculateAmounts(cart(lines, { packages }));
        for (const lineId of ['p1-mint', 'p1-toast']) {
            const refunded = refundPieces(ordered(old, lines), lineId).lines;
            const { amounts, rows } = change(
                refunded,
                cart([...lines, order('wine')], { packages }),
                old.packages,
            );
            expect(netAndVat(rows)).toEqual([[1899, 330]]);
            expect(amounts.packages).toEqual(old.packages);
            expect(amounts.lines.slice(0, 3)).toEqual(old.lines);
        }
    });

    it('keeps the saving when a dish of the package is replaced', () => {
        const { lines, copy } = firstPackage();
        const packages = [copy];
        const old = calculateAmounts(cart(lines, { packages }));
        const { lines: refunded } = refundPieces(
            ordered(old, lines),
            'p1-mint',
        );
        const { amounts } = change(
            refunded,
            cart(
                lines.map((line) =>
                    line.dishId === 'toast'
                        ? {
                              ...line,
                              lineId: 'brown',
                              choices: [{ priceCents: 35 }],
                          }
                        : line,
                ),
                { packages },
            ),
            old.packages,
        );
        expect(amounts.packages).toEqual([{ key: 'p1', savingCents: 263 }]);
    });

    it('gives a fixed amount and points only once', () => {
        const soups = [order('soup', 2)];
        const discountsAsAdded = [amountOff(300), pointsOff(50)];
        const { lines } = refundPieces(
            ordered(calculateAmounts(cart(soups, { discountsAsAdded }))),
            'soup',
        );
        const { amounts } = change(
            lines,
            cart([...soups, order('wine')], { discountsAsAdded }),
        );
        expect(amounts.total.couponCents).toBe(300);
        expect(amounts.total.pointsCents).toBe(250);
        expect(amounts.pointsSpent).toBe(50);
    });

    it.each([
        ['fixed', { kind: 'fixed', amountCents: 500 } as const, 500],
        ['percent', { kind: 'percent', percentHundredths: 2000 } as const, 440],
    ])('gives the %s maximum of points only once', (_name, maximum, cents) => {
        const input = cart([order('soup', 4)], {
            discountsAsAdded: [pointsOff(200)],
            points: { ...RULES, maximum },
        });
        const { lines } = refundPieces(
            ordered(calculateAmounts(input)),
            'soup',
        );
        const { amounts, differenceCents } = change(lines, input);
        expect(amounts.total.pointsCents).toBe(cents);
        expect(differenceCents).toBe(0);
    });

    it.each([
        ['higher', { kind: 'percent', percentHundredths: 5000 } as const, 1000],
        ['lower', { kind: 'percent', percentHundredths: 2000 } as const, 1000],
        ['fixed', { kind: 'fixed', amountCents: 300 } as const, 1000],
    ])('keeps points under a %s maximum of today', (_name, maximum, cents) => {
        const dish = order('grill', 1, { dishCents: 2000 });
        const discountsAsAdded = [pointsOff(200)];
        const placed = calculateAmounts(cart([dish], { discountsAsAdded }));
        const { amounts, differenceCents } = change(
            ordered(placed),
            cart([dish, order('mint')], {
                discountsAsAdded,
                points: { ...RULES, maximum },
            }),
        );
        expect(amounts.total.pointsCents).toBe(cents);
        expect(differenceCents).toBe(295);
    });

    it('gives no cent more when the points were rounded up', () => {
        const maximum = { kind: 'percent', percentHundredths: 2000 } as const;
        const input = cart([order('soup', 4), order('fries')], {
            discountsAsAdded: [pointsOff(200)],
            points: { ...RULES, maximum },
        });
        const placed = calculateAmounts(input);
        expect(placed.total.pointsCents).toBe(506);
        expect(placed.pointsSpent).toBe(102);
        const again = change(ordered(placed), {
            ...input,
            discountsAsAdded: [pointsOff(placed.pointsSpent)],
        });
        expect(again.differenceCents).toBe(0);
    });

    it('keeps what the bank took back out of a cheaper order', () => {
        const input = cart([order('grill'), order('beer')]);
        const placed = calculateAmounts(input);
        const back = shareOfLines(ordered(placed), 1245);
        const changed = change(
            afterChargeback(ordered(placed), back),
            cart([order('beer')]),
        );
        expect(changed.differenceCents).toBe(-285);
        expect(subtractRows([...placed.rates, ...changed.rows], back)).toEqual([
            expect.objectContaining({
                vatRate: 2100,
                netCents: 85,
                vatCents: 15,
            }),
        ]);
    });

    it('keeps money of a refund that failed on a dish without pieces', () => {
        const input = cart([order('soup', 1), order('wine')]);
        const lines = ordered(calculateAmounts(input)).map((line) =>
            line.lineId === 'soup' ? { ...line, refundedPieces: 1 } : line,
        );
        expect(change(lines, input).rows).toEqual([]);
        const removed = lines.map((line) =>
            line.lineId === 'soup'
                ? { ...line, pieces: 0, refundedPieces: 0 }
                : line,
        );
        expect(change(removed, cart([order('wine')])).rows).toEqual([]);
    });

    it.each([
        ['percent', { kind: 'percent', percentHundredths: 1000 }, 110],
        ['per product', { kind: 'per_product', amountCents: 100 }, 200],
    ] as const)('counts refunded pieces for a %s maximum', (...example) => {
        const [, kind, cents] = example;
        const soups = [order('soup', 4)];
        const input = (lines: AmountsLine[]) =>
            cart(lines, {
                discountsAsAdded: [
                    {
                        ...kind,
                        code: 'two',
                        lineIds: lines.map(({ lineId }) => lineId),
                        maximumPieces: 2,
                    },
                ],
            });
        const old = calculateAmounts(input(soups));
        expect(old.coupons).toEqual([{ code: 'two', cents, pieces: 2 }]);

        for (const pieces of [1, 2, 3]) {
            const { lines } = refundPieces(ordered(old), 'soup', pieces);
            const { amounts, differenceCents } = change(lines, input(soups));
            expect(differenceCents).toBe(0);
            expect(amounts.coupons).toEqual(old.coupons);
        }
    });

    it('refuses a refunded coupon without its code', () => {
        const input = withTenPercent([order('soup', 2)]);
        const { lines } = refundPieces(
            ordered(calculateAmounts(input)),
            'soup',
        );
        expect(() =>
            change(
                lines.map((line) => ({ ...line, refundedCoupons: [] })),
                input,
            ),
        ).toThrow(RangeError);
    });
});

describe('openRows', () => {
    const sale = ledger('sale', 'order', PATH_ORDER.rates);
    const more = ledger(
        'change',
        'more',
        change(ordered(PATH_ORDER), cart([PATH_DISH, order('soup', 2)])).rows,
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
        expect(openRows(sale, 2500)).toEqual(oppositeRows(PATH_ORDER.rates));
        const cheaper = ledger(
            'change',
            'less',
            change(ordered(PATH_ORDER), cart([PATH_DISH])).rows,
        );
        expect(netAndVat(openRows([...sale, ...cheaper], 1950))).toEqual([
            [-1950, -161],
        ]);
    });

    it('takes back an order without anything to pay', () => {
        const free = calculateAmounts(
            cart([order('soup')], { discountsAsAdded: [amountOff(1000)] }),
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
        const rows = openRows([...sale, ...wine], 1000);
        expect(rows.map(({ netCents }) => netCents)).toEqual([-225, -775]);
    });

    it('refuses more than was sold', () => {
        const refund = ledger('refund', 'one', oppositeRows(PATH_ORDER.rates));
        expect(() => openRows([...sale, ...refund], 3000)).toThrow(RangeError);
    });
});

describe('a saving that is higher than the package gives today', () => {
    const { copy, lines: inPackage } = firstPackage();
    const amounts = calculateAmounts(cart(inPackage, { packages: [copy] }));
    const higherCents = 21;
    const lines = ordered(amounts, inPackage).map((line, place) =>
        place === 0
            ? {
                  ...line,
                  baseCents: line.baseCents - higherCents,
                  netCents: line.netCents - higherCents,
                  packageCents: line.packageCents + higherCents,
              }
            : line,
    );
    const packages = amounts.packages.map(({ key, savingCents }) => ({
        key,
        savingCents: savingCents + higherCents,
    }));

    it('stays when a change only adds a dish', () => {
        const added = [...inPackage, order('fries')];
        const changed = change(
            lines,
            cart(added, { packages: [copy] }),
            packages,
        );
        expect(changed.amounts.packages).toEqual(packages);
        expect(changed.differenceCents).toBe(333);
    });
});

describe('any row of refunds and changes', () => {
    it('keeps every sum and never goes below zero', () => {
        const random = makeRandom(18);
        for (const _ of times(1000, () => null)) {
            checkRandomOrder(random);
        }
    });
});
