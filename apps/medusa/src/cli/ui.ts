import chalk from 'chalk';
import type { ArgsDef } from 'citty';
import { json2csv } from 'json-2-csv';

export type Row = Readonly<Record<string, boolean | number | string | null>>;

export const Format = {
    Csv: 'csv',
    Json: 'json',
    Table: 'table',
} as const;

export type Format = (typeof Format)[keyof typeof Format];

export const FORMAT_ARGS = {
    format: {
        default: Format.Table,
        description: 'How the list is written',
        options: Object.values(Format),
        type: 'enum',
    },
} satisfies ArgsDef;

export const NOTHING = 'Niets gevonden.';

function textOf(value: Row[string]): number | string {
    if (value === null) {
        return '-';
    }
    if (typeof value === 'boolean') {
        return value ? 'ja' : 'nee';
    }
    return typeof value === 'string' ? value.replaceAll(/\s+/g, ' ') : value;
}

export const ui = {
    fail(message: string): void {
        process.stderr.write(`${chalk.red('✗')} ${message}\n`);
    },
    lines(lines: readonly string[], format: Format = Format.Table): void {
        const text =
            format === Format.Json
                ? JSON.stringify(lines, null, 4)
                : lines.join('\n');
        process.stdout.write(`${text}\n`);
    },
    rows(rows: readonly Row[], format: Format = Format.Table): void {
        if (format === Format.Json) {
            ui.lines([JSON.stringify(rows, null, 4)]);
        } else if (format === Format.Csv) {
            ui.lines([
                json2csv(
                    rows.map((row) => ({ ...row })),
                    { emptyFieldValue: '', preventCsvInjection: true },
                ),
            ]);
        } else if (rows.length === 0) {
            ui.lines([NOTHING]);
        } else {
            ui.lines([
                Bun.inspect.table(
                    rows.map((row) =>
                        Object.fromEntries(
                            Object.entries(row).map(([name, value]) => [
                                name,
                                textOf(value),
                            ]),
                        ),
                    ),
                ),
            ]);
        }
    },
};
