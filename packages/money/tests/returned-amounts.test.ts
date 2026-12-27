import { describe, expect, it } from 'vitest';

import {
    type AmountsInput,
    type AmountsLine,
    calculateAmounts,
    priceOfPiece,
} from '../src/calculate-amounts.ts';
import { changeAmounts } from '../src/change-amounts.ts';
import { oppositeRows, subtractRows } from '../src/columns.ts';
import { giveBackChargeback } from '../src/move-amounts.ts';
import { refundAmounts, shareOfLines } from '../src/refund-amounts.ts';
import { takeOffReturned } from '../src/returned-amounts.ts';
import { amountOff, cart, order, percentOff } from './examples.ts';
import {
    afterChange,
    afterChargeback,
    afterRefund,
    ordered,
    refundOf,
} from './orders.ts';

const soup = (pieces: number) => order('soup', pieces, { lineId: 'soup' });
const wine = order('wine', 1, { lineId: 'wine' });

function orderOf(lines: AmountsLine[], percent: number) {
    return cart(lines, {
        discountsAsAdded: percent > 0 ? [percentOff(percent, lines)] : [],
    });
}

function pricesOf(lines: readonly AmountsLine[]): Map<string, number> {
    return new Map(lines.map((line) => [line.lineId, priceOfPiece(line)]));
}

function brokenPackage() {
    const grill = order('grill', 1, { lineId: 'grill', packageKey: 'p1' });
    const soups = order('soup', 2, { lineId: 'soup', packageKey: 'p1' });
    const packages = [
        {
            key: 'p1',
            price: { rule: 'percent' as const, percentHundredths: 1000 },
            items: [
                { dishId: 'grill', pieces: 1 },
                { dishId: 'soup', pieces: 2 },
            ],
        },
    ];
    return {
        after: cart([grill], { packages }),
        before: cart([grill, soups], { packages }),
    };
}

function fixedCoupon() {
    const discountsAsAdded = [amountOff(500)];
    return {
        after: cart([wine], { discountsAsAdded }),
        before: cart([soup(1), wine], { discountsAsAdded }),
    };
}

function returned(
    before: AmountsLine[],
    after: AmountsLine[],
    bankCents: number,
    percent = 0,
) {
    return returnedOf(
        orderOf(before, percent),
        orderOf(after, percent),
        bankCents,
    );
}

function returnedOf(
    oldOrder: AmountsInput,
    newOrder: AmountsInput,
    bankCents: number,
) {
    const [before, after] = [oldOrder.lines, newOrder.lines];
    const sold = calculateAmounts(oldOrder);
    const { packages } = sold;
    const lines = ordered(sold, before);
    const shares = shareOfLines(lines, bankCents).map((share) => ({
        ...share,
        pieces: 0,
    }));
    const atBank = afterChargeback(lines, shares);
    const change = changeAmounts({ lines: atBank, newOrder, packages });
    const back = giveBackChargeback({
        lines: afterChange(atBank, change.amounts, [...before, ...after]),
        shares,
    });
    const result = takeOffReturned({
        lines: back.lines,
        pieceCents: pricesOf(after),
        shares,
    });
    const straight = changeAmounts({ lines, newOrder, packages });
    const booked = [
        ...sold.rates,
        ...oppositeRows(shares),
        ...change.rows,
        ...shares,
    ];
    return { booked, result, sold, straight };
}

describe('money of a bank for dishes that are gone', () => {
    it('leaves the order as the change alone would have', () => {
        const { booked, result } = returned([soup(1), wine], [wine], 2449);
        expect(result.rows).toMatchObject([
            { netCents: -550, vatCents: -45, vatRate: 900 },
        ]);
        expect(subtractRows([...booked, ...result.rows], [])).toMatchObject([
            { netCents: 1899, vatCents: 330, vatRate: 2100 },
        ]);
    });

    it.each([
        ['a part at the bank', soup(1), [wine], 1000, 0],
        ['one of two pieces', soup(2), [soup(1), wine], 2999, 0],
        ['one of two pieces, with 10%', soup(2), [soup(1), wine], 2699, 1000],
        ['a dish with 10%', soup(1), [wine], 2204, 1000],
    ])('%s', (_name, first, after, bankCents, percent) => {
        const { booked, result, straight } = returned(
            [first, wine],
            after,
            bankCents,
            percent,
        );
        const kept = subtractRows([...booked, ...result.rows], []);
        expect(kept.reduce((sum, { netCents }) => sum + netCents, 0)).toBe(
            straight.amounts.total.netCents,
        );
        expect(
            subtractRows(kept, result.lines).every(
                ({ netCents, vatCents }) => netCents === 0 && vatCents === 0,
            ),
        ).toBe(true);
    });

    it('owes nothing for a dish that was refunded whole meanwhile', () => {
        const both = [soup(1), wine];
        const lines = ordered(calculateAmounts(cart(both)), both);
        const shares = shareOfLines(lines, 1899).map((share) => ({
            ...share,
            pieces: 0,
        }));
        const atBank = afterChargeback(lines, shares);
        const refund = refundAmounts(
            refundOf(atBank, {
                target: {
                    what: 'lines',
                    lines: [{ lineId: 'soup', pieces: 1 }],
                },
            }),
        );
        const back = giveBackChargeback({
            lines: afterRefund(atBank, refund),
            shares,
        });
        expect(refund.amountCents).toBe(550);
        expect(
            takeOffReturned({
                lines: back.lines,
                pieceCents: pricesOf(both),
                shares,
            }).rows,
        ).toEqual([]);
    });

    it('owes the piece that was removed, not the one refunded before', () => {
        const two = [soup(2), wine];
        const one = [soup(1), wine];
        const sold = ordered(calculateAmounts(cart(two)), two);
        const lines = afterRefund(
            sold,
            refundAmounts(
                refundOf(sold, {
                    target: {
                        what: 'lines',
                        lines: [{ lineId: 'soup', pieces: 1 }],
                    },
                }),
            ),
        );
        const shares = shareOfLines(lines, 2449).map((share) => ({
            ...share,
            pieces: 0,
        }));
        const atBank = afterChargeback(lines, shares);
        const { amounts } = changeAmounts({
            lines: atBank,
            newOrder: cart(one),
            packages: [],
        });
        const back = giveBackChargeback({
            lines: afterChange(atBank, amounts, two),
            shares,
        });
        expect(
            takeOffReturned({
                lines: back.lines,
                pieceCents: pricesOf(one),
                shares,
            }).rows,
        ).toMatchObject([{ netCents: -550, vatCents: -45, vatRate: 900 }]);
    });

    it('owes nothing again when a second chargeback comes back', () => {
        const [first, second] = [
            [soup(2), wine],
            [soup(1), wine],
        ];
        const { result } = returned(first, second, 2699, 1000);
        expect(
            result.lines.find(({ lineId }) => lineId === 'soup'),
        ).toMatchObject({ couponCents: 55, grossCents: 550, netCents: 495 });
        const shares = shareOfLines(result.lines, 2204).map((share) => ({
            ...share,
            pieces: 0,
        }));
        const back = giveBackChargeback({
            lines: afterChargeback(result.lines, shares),
            shares,
        });
        expect(
            takeOffReturned({
                lines: back.lines,
                pieceCents: pricesOf(second),
                shares,
            }).rows,
        ).toEqual([]);
    });

    it.each([
        ['a broken package', brokenPackage(), 990, 865],
        ['a fixed coupon', fixedCoupon(), 300, 550],
    ])(
        'known limit: %s keeps its share of the discount',
        (_name, { after, before }, owedCents, exactCents) => {
            const { result, sold, straight } = returnedOf(
                before,
                after,
                calculateAmounts(before).total.netCents,
            );
            const kept = result.lines.reduce(
                (sum, { netCents }) => sum + netCents,
                0,
            );
            expect(sold.total.netCents - kept).toBe(owedCents);
            expect(-straight.differenceCents).toBe(exactCents);
        },
    );

    it('takes nothing off when every dish is still there', () => {
        const same = [soup(2), wine];
        expect(returned(same, same, 2999).result.rows).toEqual([]);
        expect(returned(same, same, 2699, 1000).result.rows).toEqual([]);
    });
});
