import { OrderingSettings } from '@minomarkt/shared/settings/ordering';
import { AmountPart, AmountRowKind } from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    StandardQuestion,
    StandardReport,
    StockFilter,
} from '../../../../../src/workflows/reports/read/standard/question.ts';
import { readStandardReport } from '../../../../../src/workflows/reports/read/standard/read.ts';
import { rowsOf } from '../blocks.ts';
import { DAY, pretendShop, tablesOf } from '../pretend-shop.ts';

const { readSettings, readStoredCatalogue } = vi.hoisted(() => ({
    readSettings: vi.fn(),
    readStoredCatalogue: vi.fn(),
}));

vi.mock('../../../../../src/modules/system/settings/read.ts', () => ({
    readSettings,
}));
vi.mock(
    '../../../../../src/workflows/menu/stored-catalogue.ts',
    async (original) => ({
        ...(await original<object>()),
        readStoredCatalogue,
    }),
);

const NOW = new Date('2027-01-09T13:30:00.000Z');
const TODAY = { from: DAY, to: DAY };

const dish = (id: string, title: string) => ({
    id,
    title,
    variants: [{ id: `${id}_variant`, sku: `NR-${id}` }],
});

const choice = (id: string, label: string, available = true) => ({
    id,
    label,
    available,
    variant_id: `${id}_variant`,
});

function stock(filter: StockFilter = StockFilter.All) {
    return readStandardReport(
        pretendShop({}),
        StandardReport.Stock,
        StandardQuestion.parse({ period: TODAY, stock: filter }),
        NOW,
    );
}

beforeEach(() => {
    readSettings.mockReset().mockResolvedValue(
        OrderingSettings.parse({ lowStockAt: 2 }),
    );
    readStoredCatalogue.mockReset().mockResolvedValue({
        choices: [choice('cheese', 'Kaas'), choice('ham', 'Ham', false)],
        details: [
            { product_id: 'cake', available: true, low_stock_at: 5 },
            { product_id: 'soup', available: false, low_stock_at: null },
        ],
        dishChoices: [
            {
                available: null,
                choice_id: 'cheese',
                label: null,
                product_id: 'soup',
                variant_id: 'own_variant',
            },
        ],
        dishes: [
            dish('cake', 'Taart'),
            dish('soup', 'Soep'),
            dish('wrap', 'Wrap'),
        ],
        stock: new Map([
            ['cake_variant', 4],
            ['soup_variant', 0],
            ['ham_variant', 3],
            ['own_variant', 2],
        ]),
    });
});

describe('the stock report', () => {
    it('lists dishes and choices, without a number as unlimited', async () => {
        const report = await stock();
        expect(report.dateName).toBe('Stand van nu');
        expect(rowsOf(report, 'Voorraad')).toEqual([
            ['Ham', 'Keuze', null, 'Uit', 3],
            ['Kaas', 'Keuze', null, 'Aan', 'Onbeperkt'],
            ['Kaas (Soep)', 'Keuze', null, 'Aan', 2],
            ['Soep', 'Gerecht', 'NR-soup', 'Uit', 0],
            ['Taart', 'Gerecht', 'NR-cake', 'Aan', 4],
            ['Wrap', 'Gerecht', 'NR-wrap', 'Aan', 'Onbeperkt'],
        ]);
    });

    it.each([
        [StockFilter.Low, ['Kaas (Soep)', 'Taart']],
        [StockFilter.SoldOut, ['Soep']],
    ])('can show only what is %s', async (filter, names) => {
        const rows = rowsOf(await stock(filter), 'Voorraad');
        expect(rows.map(([name]) => name)).toEqual(names);
    });
});

describe('the VAT per rate', () => {
    it('adds up the rows by their tax day', async () => {
        const { Refund, Sale } = AmountRowKind;
        const scope = pretendShop(
            tablesOf([
                {
                    number: 1,
                    rows: [
                        { kind: Sale, cents: 1090, vatCents: 90 },
                        {
                            kind: Sale,
                            cents: 1210,
                            vatCents: 210,
                            vatRate: 2100,
                        },
                        {
                            kind: Sale,
                            cents: 25,
                            part: AmountPart.Deposit,
                            vatRate: 0,
                        },
                    ],
                },
                {
                    number: 2,
                    rows: [
                        {
                            kind: Refund,
                            cents: -109,
                            vatCents: -9,
                            bookedOn: '2027-01-08',
                            taxDay: DAY,
                        },
                        {
                            kind: Sale,
                            cents: 109,
                            vatCents: 9,
                            taxDay: '2027-01-08',
                        },
                    ],
                },
            ]),
        );
        const report = await readStandardReport(
            scope,
            StandardReport.Vat,
            StandardQuestion.parse({ period: TODAY }),
            NOW,
        );
        expect(report.dateName).toBe('Btw-dag: 9 jan 2027');
        expect(rowsOf(report, 'Btw per tarief')).toEqual([
            ['Gerechten', 9, 900, 81, 2],
            ['Gerechten', 21, 1000, 210, 1],
            ['Statiegeld', 0, 25, 0, 1],
            ['Totaal', null, 1925, 291, 2],
        ]);
    });
});
