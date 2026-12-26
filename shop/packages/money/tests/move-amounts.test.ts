import { describe, expect, it } from 'vitest';

import { calculateAmounts } from '../src/calculate-amounts.ts';
import { moveAmounts } from '../src/move-amounts.ts';
import { refundAmounts } from '../src/refund-amounts.ts';
import { cart, order } from './examples.ts';
import {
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
