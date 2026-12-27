import type { MedusaContainer } from '@medusajs/framework/types';
import type { ReportBlock, ReportValue } from '@minomarkt/shared/shapes/report';
import { AmountPart } from '@minomarkt/shared/values/order';

import { LEDGER_MODULE } from '~/modules/ledger/index';
import type { LedgerService } from '~/modules/ledger/service';
import type { StoredRow } from '~/workflows/place/write-amount-rows';
import type { Period } from '~/workflows/reports/read/period';
import { cents, count, percent, text } from '~/workflows/reports/read/view';

import {
    comparisonBlocks,
    courseBlock,
    readWithCompared,
    sortedTable,
    type StandardQuestion,
} from './question';

const RATE_PARTS = 100;
const AMOUNT_COLUMNS = ['Grondslag', 'Btw', 'Bestellingen'];

export function readTaxRows(
    scope: MedusaContainer,
    { from, to }: Period,
): Promise<StoredRow[]> {
    return scope
        .resolve<LedgerService>(LEDGER_MODULE)
        .listAmountRows(
            { tax_day: { $gte: from, $lte: to } },
            { order: { created_at: 'ASC', id: 'ASC' } },
        );
}

export function partName(part: AmountPart): string {
    return part === AmountPart.Goods ? 'Gerechten' : 'Statiegeld';
}

export function perRate(
    rows: readonly StoredRow[],
): (readonly [StoredRow, readonly StoredRow[]])[] {
    return [
        ...Map.groupBy(
            rows,
            ({ part, vat_rate }) => `${part}:${vat_rate}`,
        ).values(),
    ]
        .flatMap((own) => {
            const [first] = own;
            return first ? [[first, own] as const] : [];
        })
        .toSorted(
            ([one], [other]) =>
                partName(one.part).localeCompare(partName(other.part), 'nl') ||
                one.vat_rate - other.vat_rate,
        );
}

export function rateCell({ vat_rate }: StoredRow): ReportValue {
    return percent(vat_rate / RATE_PARTS);
}

function amountsOf(rows: readonly StoredRow[]): ReportValue[] {
    return [
        cents(rows.reduce((sum, { base_cents }) => sum + base_cents, 0)),
        cents(rows.reduce((sum, { vat_cents }) => sum + vat_cents, 0)),
        count(new Set(rows.map(({ order_id }) => order_id)).size),
    ];
}

export async function vatReport(
    scope: MedusaContainer,
    { compare, sort }: StandardQuestion,
    period: Period,
): Promise<ReportBlock[]> {
    const [rows, earlier] = await readWithCompared(compare, period, (asked) =>
        readTaxRows(scope, asked),
    );
    const totals = amountsOf(rows);
    return [
        sortedTable(
            'Btw per tarief',
            ['Onderdeel', 'Tarief', ...AMOUNT_COLUMNS],
            perRate(rows).map(([first, own]) => [
                text(partName(first.part)),
                rateCell(first),
                ...amountsOf(own),
            ]),
            sort,
            [null, ...totals],
        ),
        ...comparisonBlocks(
            compare,
            AMOUNT_COLUMNS,
            totals,
            earlier && amountsOf(earlier),
        ),
        courseBlock(
            period,
            rows.map(({ created_at, tax_day, vat_cents }) => ({
                at: created_at,
                day: tax_day,
                value: vat_cents,
            })),
            cents,
        ),
    ];
}
