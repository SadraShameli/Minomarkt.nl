import type { MedusaContainer } from '@medusajs/framework/types';
import type { ReportBlock, ReportValue } from '@minomarkt/shared/shapes/report';

import type { Period } from '~/workflows/reports/read/period';
import { cents, count, text } from '~/workflows/reports/read/view';

import {
    comparisonBlocks,
    courseBlock,
    readWithCompared,
    sortedTable,
    type StandardQuestion,
} from './question';
import {
    netSalesOf,
    NO_CATEGORY,
    ordersOf,
    piecesOf,
    readSoldLines,
    type SoldCategory,
    type SoldLine,
} from './sold-lines';

const AMOUNT_COLUMNS = ['Stuks', 'Netto omzet', 'Gerechten', 'Bestellingen'];
const WITHOUT: SoldCategory = { id: '', name: NO_CATEGORY };

function amountsOf(lines: readonly SoldLine[]): ReportValue[] {
    return [
        count(piecesOf(lines)),
        cents(netSalesOf(lines)),
        count(new Set(lines.map(({ dishKey }) => dishKey)).size),
        count(ordersOf(lines)),
    ];
}

function rowsOf(lines: readonly SoldLine[]): ReportValue[][] {
    const placed = lines.flatMap((line) =>
        (line.categories.length === 0 ? [WITHOUT] : line.categories).map(
            ({ id, name }) => ({ id, line, name }),
        ),
    );
    return [...Map.groupBy(placed, ({ id }) => id).values()].map((own) => [
        text(own[0]?.name ?? NO_CATEGORY),
        ...amountsOf(own.map(({ line }) => line)),
    ]);
}

export async function categoriesReport(
    scope: MedusaContainer,
    question: StandardQuestion,
    period: Period,
): Promise<ReportBlock[]> {
    const [lines, earlier] = await readWithCompared(
        question.compare,
        period,
        (asked) => readSoldLines(scope, question, asked),
    );
    const totals = amountsOf(lines);
    const byNetSales = { column: 2, descending: true };
    return [
        sortedTable(
            'Categorieën',
            ['Categorie', ...AMOUNT_COLUMNS],
            rowsOf(lines),
            question.sort ?? byNetSales,
            totals,
        ),
        ...comparisonBlocks(
            question.compare,
            AMOUNT_COLUMNS,
            totals,
            earlier && amountsOf(earlier),
        ),
        courseBlock(
            period,
            lines.map(({ at, day, netSalesCents }) => ({
                at,
                day,
                value: netSalesCents,
            })),
            cents,
        ),
    ];
}
