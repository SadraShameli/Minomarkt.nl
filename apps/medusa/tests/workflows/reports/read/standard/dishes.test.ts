import {
    barsOf,
    rowsOf,
} from '@minomarkt/medusa/tests/workflows/reports/read/blocks';
import {
    DAY,
    type PretendOrder,
    pretendShop,
    saleOf,
    tablesOf,
} from '@minomarkt/medusa/tests/workflows/reports/read/pretend-shop';
import type { ReportBlock, ReportView } from '@minomarkt/shared/shapes/report';
import { AmountRowKind, OrderState } from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import { categoriesReport } from '~/workflows/reports/read/standard/categories';
import { dishesReport } from '~/workflows/reports/read/standard/dishes';
import {
    Comparison,
    StandardQuestion,
} from '~/workflows/reports/read/standard/question';

vi.mock('~/modules/system/settings/read', () => ({
    readSettings: vi.fn(),
}));

const TODAY = { from: DAY, to: DAY };

const choice = (label: string, priceCents: number) => ({
    choiceId: label,
    groupId: 'extra',
    groupTitle: 'Extra',
    label,
    priceCents,
});

const ORDERS: readonly PretendOrder[] = [
    {
        number: 1,
        rows: [saleOf(1234)],
        dishes: [
            {
                name: 'Pizza',
                pieces: 2,
                cents: 1000,
                vatCents: 83,
                lineId: 'pizza_1',
                choices: [choice('Kaas', 100), choice('Ja', 0)],
            },
            { name: 'Oud gerecht', pieces: 1, cents: 234, lineId: 'old_1' },
        ],
    },
    {
        number: 2,
        placedAt: '2027-01-09T10:00:00.000Z',
        rows: [saleOf(1500), { kind: AmountRowKind.Refund, cents: -500 }],
        dishes: [
            {
                name: 'Pizza nieuw',
                pieces: 3,
                refunded: 1,
                refundedCents: 500,
                cents: 1500,
                lineId: 'pizza_2',
                choices: [choice('Kaas', 100)],
            },
        ],
    },
    {
        number: 3,
        state: OrderState.Cancelled,
        rows: [saleOf(1000)],
        dishes: [{ name: 'Pizza', pieces: 9, cents: 1000, lineId: 'pizza_3' }],
    },
];

const ITEMS = [
    { id: 'pizza_1', product_id: 'pizza', variant_sku: 'P1' },
    { id: 'pizza_2', product_id: 'pizza', variant_sku: 'P1' },
    { id: 'old_1', product_id: null, variant_sku: null },
];

const PRODUCTS = [
    {
        id: 'pizza',
        categories: [
            { id: 'cat_1', name: 'Pizza’s' },
            { id: 'cat_2', name: 'Aanraders' },
        ],
    },
];

const SHOP = pretendShop(tablesOf(ORDERS), ({ entity }) =>
    entity === 'product' ? PRODUCTS : ITEMS,
);

function question(values: object = {}): StandardQuestion {
    return StandardQuestion.parse({ period: TODAY, ...values });
}

function viewOf(blocks: ReportBlock[]): ReportView {
    return {
        blocks,
        contents: '',
        dateName: '',
        madeAt: '',
        title: '',
    };
}

describe('the dishes report', () => {
    it('shows choices under their dish and keeps an old name', async () => {
        const report = viewOf(await dishesReport(SHOP, question(), TODAY));
        expect(rowsOf(report, 'Gerechten')).toEqual([
            ['Pizza nieuw', 'P1', 4, 1917, 2, 'Pizza’s, Aanraders', null],
            ['–\u00A0Kaas', null, 4, null, 2, null, 400],
            ['–\u00A0Extra: ja', null, 2, null, 1, null, 0],
            ['Oud gerecht', null, 1, 234, 1, 'Zonder categorie', null],
            ['Totaal', null, 5, 2151, 2, null, null],
        ]);
    });

    it('keeps the choices under their dish when it is sorted', async () => {
        const report = viewOf(
            await dishesReport(
                SHOP,
                question({ sort: { column: 0, descending: false } }),
                TODAY,
            ),
        );
        expect(rowsOf(report, 'Gerechten').map(([name]) => name)).toEqual([
            'Oud gerecht',
            'Pizza nieuw',
            '–\u00A0Kaas',
            '–\u00A0Extra: ja',
            'Totaal',
        ]);
    });

    it('is compared and drawn', async () => {
        const report = viewOf(
            await dishesReport(
                SHOP,
                question({ compare: Comparison.LastYear }),
                TODAY,
            ),
        );
        expect(rowsOf(report, 'Vergelijking')).toEqual([
            ['Deze periode', 5, 2151, 2],
            ['Dezelfde periode vorig jaar', 0, 0, 0],
        ]);
        expect(barsOf(report, 'Verloop')).toHaveLength(24);
    });
});

describe('the categories report', () => {
    it('counts a dish in both categories and once in the total', async () => {
        const report = viewOf(await categoriesReport(SHOP, question(), TODAY));
        expect(rowsOf(report, 'Categorieën')).toEqual([
            ['Pizza’s', 4, 1917, 1, 2],
            ['Aanraders', 4, 1917, 1, 2],
            ['Zonder categorie', 1, 234, 1, 1],
            ['Totaal', 5, 2151, 2, 2],
        ]);
    });
});
