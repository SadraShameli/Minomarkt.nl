import { AmountPart, AmountRowKind } from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import {
    type ComparedLine,
    differsFromOld,
    layBesideOld,
    readTaxLines,
    readTaxLinesReport,
} from '../../../../src/workflows/reports/read/tax-lines.ts';
import { NAMES_WHAT_COUNTS, rowsOf } from './blocks.ts';
import { DAY, pretendShop, tablesOf } from './pretend-shop.ts';

vi.mock('../../../../src/modules/system/settings/read.ts', () => ({
    readSettings: vi.fn(),
}));

const { Refund, Sale } = AmountRowKind;
const QUARTER = { from: '2027-01-01', to: '2027-03-31' };

const SHOP = pretendShop(
    tablesOf([
        {
            number: 12,
            rows: [
                { kind: Sale, cents: 1090, vatCents: 90, couponCents: 10 },
                {
                    kind: Refund,
                    cents: -1090,
                    vatCents: -90,
                    bookedOn: '2027-04-01',
                },
            ],
        },
        {
            number: 7,
            rows: [
                { kind: Sale, cents: 1210, vatCents: 210, vatRate: 2100 },
                { kind: Sale, cents: 1090, vatCents: 90, source: 'once' },
                {
                    kind: Sale,
                    cents: -1090,
                    vatCents: -90,
                    source: 'once:undone',
                },
            ],
        },
    ]),
);

function line(values: Partial<ComparedLine> = {}): ComparedLine {
    return {
        kind: Sale,
        netCents: 1090,
        orderNumber: 12,
        part: AmountPart.Goods,
        taxDay: DAY,
        vatCents: 90,
        vatRate: 900,
        ...values,
    };
}

describe('the lines of a past quarter', () => {
    it('are one per order, kind and rate', async () => {
        await expect(readTaxLines(SHOP, QUARTER)).resolves.toEqual([
            line({
                netCents: 1210,
                orderNumber: 7,
                vatCents: 210,
                vatRate: 2100,
            }),
            line(),
        ]);
    });

    it('are a table without names', async () => {
        const report = await readTaxLinesReport(SHOP, QUARTER);
        expect(rowsOf(report, 'Regels')[1]).toEqual([
            12,
            DAY,
            DAY,
            'Verkoop',
            'Gerechten',
            9,
            ...[1100, 0, 10, 0, 1090, 1000, 90],
        ]);
        for (const named of NAMES_WHAT_COUNTS) {
            expect(report.contents).toMatch(named);
        }
    });
});

describe('the lines beside those of the old shop', () => {
    it('are equal when every amount is', () => {
        const both = layBesideOld([line()], [line()]);
        expect(both).toHaveLength(1);
        expect(both.filter(differsFromOld)).toEqual([]);
    });

    it('add up two refunds of one day', () => {
        const refund = line({ kind: Refund, netCents: -100, vatCents: -8 });
        const whole = line({ kind: Refund, netCents: -200, vatCents: -16 });
        const both = layBesideOld([refund, refund], [whole]);
        expect(both.filter(differsFromOld)).toEqual([]);
    });

    it('show a difference with its reason', () => {
        const both = layBesideOld(
            [line({ vatCents: 91 }), line({ orderNumber: 13 })],
            [line(), line({ orderNumber: 14 })],
            new Map([[12, 'Afgerond per regel']]),
        );
        expect(
            both
                .filter(differsFromOld)
                .map(({ newVatCents, oldVatCents, orderNumber, reason }) => [
                    orderNumber,
                    newVatCents,
                    oldVatCents,
                    reason,
                ]),
        ).toEqual([
            [12, 91, 90, 'Afgerond per regel'],
            [13, 90, null, ''],
            [14, null, 90, ''],
        ]);
    });
});
