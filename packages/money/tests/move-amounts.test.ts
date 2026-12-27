import { describe, expect, it } from 'vitest';

import { calculateAmounts } from '../src/calculate-amounts.ts';
import { oppositeRows, subtractRows, sumPerRate } from '../src/columns.ts';
import {
    giveBackChargeback,
    giveBackRefund,
    moveAmounts,
} from '../src/move-amounts.ts';
import { refundAmounts, shareOfLines } from '../src/refund-amounts.ts';
import { cart, order } from './examples.ts';
import {
    afterChargeback,
    afterRefund,
    ledger,
    ordered,
    PATH_ORDER,
    refundOf,
} from './orders.ts';

const lines = ordered(PATH_ORDER);
const sale = ledger('sale', 'order', PATH_ORDER.rates);
const newVatRates = new Map([
    ['dish', 1000],
    ['soup', 1000],
]);

describe('moveAmounts', () => {
    it('path 40: keeps the amounts and takes the new percentage', () => {
        const moved = moveAmounts({ lines, rows: sale, newVatRates });
        expect(moved.reversedRows).toMatchObject([
            { vatRate: 900, netCents: -2500, vatCents: -206 },
        ]);
        expect(moved.saleRows).toMatchObject([
            { vatRate: 1000, grossCents: 2500, netCents: 2500, vatCents: 227 },
        ]);
        expect(moved.lines).toMatchObject([
            { vatRate: 1000, netCents: 1950, vatCents: 177 },
            { vatRate: 1000, netCents: 550, vatCents: 50 },
        ]);
    });

    it('counts again only over what was not refunded', () => {
        const refund = refundAmounts(
            refundOf(lines, {
                target: {
                    what: 'lines',
                    lines: [{ lineId: 'soup', pieces: 1 }],
                },
            }),
        );
        const moved = moveAmounts({
            lines: afterRefund(lines, refund),
            rows: [
                ...sale,
                ...ledger(
                    'refund',
                    'one',
                    refund.parts.flatMap(({ rows }) => rows),
                ),
            ],
            newVatRates,
        });
        expect(moved.reversedRows).toMatchObject([
            { netCents: -1950, vatCents: -161 },
        ]);
        expect(moved.saleRows).toMatchObject([
            { netCents: 1950, vatCents: 177 },
        ]);
        expect(moved.lines[1]).toMatchObject({ netCents: 550, vatCents: 45 });
    });

    it('leaves a refund that is on its way at the old percentage', () => {
        const refund = refundAmounts(
            refundOf(lines, {
                target: {
                    what: 'lines',
                    lines: [{ lineId: 'soup', pieces: 1 }],
                },
            }),
        );
        const moved = moveAmounts({
            lines: afterRefund(lines, refund),
            rows: sale,
            newVatRates,
        });
        expect(moved.reversedRows).toMatchObject([{ netCents: -2500 }]);
        expect(moved.saleRows).toMatchObject([
            { vatRate: 900, netCents: 550, vatCents: 45 },
            { vatRate: 1000, netCents: 1950, vatCents: 177 },
        ]);
    });

    it('leaves what the bank took back at the old percentage', () => {
        const back = shareOfLines(lines, 1000);
        const moved = moveAmounts({
            lines: afterChargeback(lines, back),
            rows: [...sale, ...ledger('chargeback', 'one', oppositeRows(back))],
            newVatRates,
        });
        expect(moved.reversedRows).toMatchObject([
            { vatRate: 900, netCents: -1500, vatCents: -124 },
        ]);
        expect(moved.saleRows).toMatchObject([
            { vatRate: 1000, netCents: 1500, vatCents: 136 },
        ]);
    });

    it('leaves the deposit without VAT', () => {
        const amounts = calculateAmounts(
            cart([order('beer', 1, { depositCents: 15 })], {
                depositMode: 'separate',
            }),
        );
        const moved = moveAmounts({
            lines: ordered(amounts),
            rows: ledger('sale', 'order', amounts.rates),
            newVatRates: new Map([['beer', 2200]]),
        });
        expect(moved.saleRows).toMatchObject([
            { part: 'goods', vatRate: 2200, netCents: 370, vatCents: 67 },
            { part: 'deposit', vatRate: 0, netCents: 15, vatCents: 0 },
        ]);
    });

    it('writes no rows for an order that was not received', () => {
        const moved = moveAmounts({ lines, rows: [], newVatRates });
        expect(moved.reversedRows).toEqual([]);
        expect(moved.saleRows).toEqual([]);
    });

    it('refuses a line without a new percentage', () => {
        expect(() =>
            moveAmounts({ lines, rows: sale, newVatRates: new Map() }),
        ).toThrow(RangeError);
    });
});

describe('giveBackRefund', () => {
    const refund = refundAmounts(
        refundOf(lines, { target: { what: 'amount', amountCents: 300 } }),
    );
    const waiting = afterRefund(lines, refund);

    it('gives the share back without rows when the rate is the same', () => {
        expect(
            giveBackRefund({ lines: waiting, refundLines: refund.lines }),
        ).toEqual({ lines, reversedRows: [], saleRows: [] });
    });

    it('moves the share to the new rate, so a full refund ends at zero', () => {
        const moved = moveAmounts({ lines: waiting, rows: sale, newVatRates });
        const failed = giveBackRefund({
            lines: moved.lines,
            refundLines: refund.lines,
        });
        expect(failed.reversedRows).toMatchObject([
            { vatRate: 900, netCents: -300, vatCents: -24 },
        ]);
        expect(failed.saleRows).toMatchObject([
            { vatRate: 1000, netCents: 300, vatCents: 27 },
        ]);
        expect(failed.lines).toMatchObject([
            { vatRate: 1000, netCents: 1950, vatCents: 177 },
            { vatRate: 1000, netCents: 550, vatCents: 50 },
        ]);

        const last = refundAmounts(refundOf(failed.lines));
        expect(
            subtractRows(
                [...moved.saleRows, ...failed.reversedRows, ...failed.saleRows],
                oppositeRows(last.parts.flatMap(({ rows }) => rows)),
            ),
        ).toEqual([]);
    });

    it('does the same for a refund that was booked before the move', () => {
        const booked = refund.parts.flatMap(({ rows }) => rows);
        const moved = moveAmounts({
            lines: waiting,
            rows: [...sale, ...ledger('refund', 'one', booked)],
            newVatRates,
        });
        const failed = giveBackRefund({
            lines: moved.lines,
            refundLines: refund.lines,
        });
        expect(
            subtractRows(
                [
                    ...moved.saleRows,
                    ...oppositeRows(booked),
                    ...failed.reversedRows,
                    ...failed.saleRows,
                ],
                failed.lines,
            ),
        ).toEqual([]);
    });
});

describe('giveBackChargeback', () => {
    const chargeBack = (amountCents: number, from = lines) =>
        shareOfLines(from, amountCents).map((share) => ({
            ...share,
            pieces: 0,
        }));

    it('changes nothing when the rate is the same', () => {
        const shares = chargeBack(1000);
        expect(
            giveBackChargeback({
                lines: afterChargeback(lines, shares),
                shares,
            }),
        ).toEqual({ lines, reversedRows: [], saleRows: [] });
    });

    it.each([
        [1000, 82, 91],
        [2500, 206, 227],
    ])(
        'sells the %i cents of the bank at the new rate',
        (amountCents, oldVatCents, newVatCents) => {
            const shares = chargeBack(amountCents);
            const booked = ledger('chargeback', 'bank', oppositeRows(shares));
            const moved = moveAmounts({
                lines: afterChargeback(lines, shares),
                rows: [...sale, ...booked],
                newVatRates,
            });
            const back = giveBackChargeback({ lines: moved.lines, shares });
            expect(sumPerRate(back.reversedRows)).toMatchObject([
                {
                    vatRate: 900,
                    netCents: -amountCents,
                    vatCents: -oldVatCents,
                },
            ]);
            expect(back.saleRows).toMatchObject([
                {
                    vatRate: 1000,
                    netCents: amountCents,
                    vatCents: newVatCents,
                },
            ]);
            expect(sumPerRate(back.lines)).toMatchObject([
                { vatRate: 1000, netCents: 2500, vatCents: 227 },
            ]);
            expect(
                subtractRows(
                    [
                        ...sale,
                        ...moved.reversedRows,
                        ...moved.saleRows,
                        ...back.reversedRows,
                        ...back.saleRows,
                    ],
                    back.lines,
                ),
            ).toEqual([]);
        },
    );

    it('leaves another chargeback at the bank', () => {
        const first = chargeBack(1000);
        const once = afterChargeback(lines, first);
        const second = chargeBack(500, once);
        const back = giveBackChargeback({
            lines: afterChargeback(once, second),
            shares: first,
        });
        expect(back.lines).toEqual(afterChargeback(lines, second));
    });
});
