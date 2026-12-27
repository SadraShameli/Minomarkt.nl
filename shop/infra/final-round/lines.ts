import { readFileSync } from 'node:fs';
import path from 'node:path';

import { SHOP_FOLDER } from './missing.ts';

const FILE = 'infra/final-round/lines.md';
const NUMBERED = /^\|\s*\d/;
const ROW = /^\| (\d+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|$/;

export interface RoundLine {
    readonly from: string;
    readonly number: number;
    readonly todo: string;
    readonly wanted: string;
}

function readRow(row: string): RoundLine {
    const [, number, from, todo, wanted] = ROW.exec(row) ?? [];
    if (!number || !from || !todo || !wanted) {
        throw new Error(
            `This row of ${FILE} needs four columns, without a | in the text: ${row}`,
        );
    }
    return {
        from: from.trim(),
        number: Number(number),
        todo: todo.trim(),
        wanted: wanted.trim(),
    };
}

export function linesIn(text: string): readonly RoundLine[] {
    return text
        .split('\n')
        .filter((row) => NUMBERED.test(row))
        .map(readRow);
}

export function readLines(shop = SHOP_FOLDER): readonly RoundLine[] {
    return linesIn(readFileSync(path.join(shop, FILE), 'utf8'));
}
