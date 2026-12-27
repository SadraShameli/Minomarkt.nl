import type { ReportCell } from '@minomarkt/emails/lib/report-value';
import { toEuros } from '@minomarkt/money';
import { momentText } from '@minomarkt/print/receipt/texts';
import type { FileFrame } from '@minomarkt/print/report/page';
import {
    type ReportBlock,
    ReportBlockKind,
    ReportValueKind,
    type ReportView,
} from '@minomarkt/shared/shapes/report';
import { json2csv } from 'json-2-csv';

const STARTS_A_FORMULA = /^\s*[=+\-@]/;
const TITLE_ROW = 1;

export function safeText(text: string): string {
    return STARTS_A_FORMULA.test(text) ? `'${text}` : text;
}

function decimalText(value: number | string): string {
    return String(value).replace('.', ',');
}

export function cellText(cell: ReportCell): string {
    if (cell === null) {
        return '';
    }
    switch (cell.kind) {
        case ReportValueKind.Cents: {
            return decimalText(toEuros(cell.value));
        }
        case ReportValueKind.Count:
        case ReportValueKind.Percent: {
            return decimalText(cell.value);
        }
        case ReportValueKind.Day: {
            return cell.value;
        }
        case ReportValueKind.Text: {
            return safeText(cell.value);
        }
    }
}

export function toTable(rows: readonly (readonly string[])[]): string {
    const width = rows.reduce((most, { length }) => Math.max(most, length), 0);
    const keys = Array.from({ length: width }, (_, place) => `c${place}`);
    return json2csv(
        rows.map((row) =>
            Object.fromEntries(
                keys.map((key, place) => [key, row[place] ?? '']),
            ),
        ),
        {
            delimiter: { field: ';' },
            excelBOM: true,
            keys,
            prependHeader: false,
        },
    );
}

function blockRows(block: ReportBlock): string[][] {
    switch (block.kind) {
        case ReportBlockKind.Figures: {
            return block.figures.map(({ earlier, label, value }) => [
                safeText(label),
                cellText(value),
                ...earlier.flatMap((before) => [
                    safeText(before.label),
                    cellText(before.value),
                ]),
            ]);
        }
        case ReportBlockKind.Table: {
            return [
                block.columns.map(safeText),
                ...block.rows.map((row) => row.map(cellText)),
            ];
        }
        case ReportBlockKind.Bars: {
            return block.bars.map(({ label, value }) => [
                safeText(label),
                cellText(value),
            ]);
        }
        case ReportBlockKind.Text: {
            return [[safeText(block.text)]];
        }
    }
}

export function reportTable(
    { blocks, contents, dateName, madeAt, title }: ReportView,
    { brand, madeBy, warning }: FileFrame,
): string {
    return toTable([
        ...(warning === null ? [] : [[safeText(warning)]]),
        [safeText(title)],
        [safeText(dateName)],
        [safeText(contents)],
        [safeText(brand)],
        [safeText(`Gemaakt op ${momentText(madeAt)} door ${madeBy}`)],
        ...blocks.flatMap((block) => [
            [],
            [safeText(block.title)],
            ...blockRows(block),
        ]),
    ]);
}

export function rowsOf({ blocks }: ReportView): number {
    return blocks.reduce(
        (total, block) => total + TITLE_ROW + blockRows(block).length,
        0,
    );
}
