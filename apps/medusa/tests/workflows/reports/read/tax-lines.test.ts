import { AmountRowKind } from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import { readTaxLinesReport } from '~/workflows/reports/read/tax-lines';

import { NAMES_WHAT_COUNTS, rowsOf } from './blocks.ts';
import { DAY, pretendShop, tablesOf } from './pretend-shop.ts';

vi.mock('~/modules/system/settings/read', () => ({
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

describe('the lines of a past quarter', () => {
    it('are a table without names', async () => {
        const report = await readTaxLinesReport(SHOP, QUARTER);
        expect(rowsOf(report, 'Regels')).toHaveLength(2);
        expect(rowsOf(report, 'Regels')[1]).toEqual([
            12,
            DAY,
            DAY,
            'Verkoop',
            'Gerechten',
            9,
            1100,
            0,
            10,
            0,
            1090,
            1000,
            90,
        ]);
        for (const named of NAMES_WHAT_COUNTS) {
            expect(report.contents).toMatch(named);
        }
    });
});
