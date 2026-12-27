import { json2csv } from 'json-2-csv';

import type { CommandAnswer, Row } from './define-command.ts';

export const Format = {
    Csv: 'csv',
    Json: 'json',
    Table: 'table',
} as const;

export type Format = (typeof Format)[keyof typeof Format];

const BETWEEN = '  ';
const NOTHING = 'Niets gevonden.';

function textOf(value: Row[string] | undefined): string {
    if (value === undefined || value === null) {
        return '-';
    }
    if (typeof value === 'boolean') {
        return value ? 'ja' : 'nee';
    }
    return String(value).replaceAll(/\s+/g, ' ');
}

function printTable(rows: readonly Row[]): string {
    const names = [...new Set(rows.flatMap((row) => Object.keys(row)))];
    const lines = [
        names,
        ...rows.map((row) => names.map((name) => textOf(row[name]))),
    ];
    const widths = names.map((_, column) =>
        Math.max(...lines.map((line) => line[column]?.length ?? 0)),
    );
    return lines
        .map((line) =>
            line
                .map((text, column) => text.padEnd(widths[column] ?? 0))
                .join(BETWEEN)
                .trimEnd(),
        )
        .join('\n');
}

export function printAnswer(answer: CommandAnswer, format: Format): string {
    if ('lines' in answer) {
        return format === Format.Json
            ? JSON.stringify(answer.lines, null, 4)
            : answer.lines.join('\n');
    }
    const { rows } = answer;
    switch (format) {
        case Format.Csv: {
            return json2csv(
                rows.map((row) => ({ ...row })),
                { emptyFieldValue: '', preventCsvInjection: true },
            );
        }
        case Format.Json: {
            return JSON.stringify(rows, null, 4);
        }
        case Format.Table: {
            return rows.length === 0 ? NOTHING : printTable(rows);
        }
    }
}
