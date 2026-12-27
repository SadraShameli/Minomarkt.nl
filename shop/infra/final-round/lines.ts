import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { SHOP_FOLDER } from './missing.ts';

const FILE = 'infra/final-round/lines.md';
const ROW = /^\| (\d+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|$/gm;

export interface RoundLine {
    readonly from: string;
    readonly number: number;
    readonly todo: string;
    readonly wanted: string;
}

export function readLines(shop = SHOP_FOLDER): readonly RoundLine[] {
    return [...readFileSync(join(shop, FILE), 'utf8').matchAll(ROW)].map(
        ([, number, from = '', todo = '', wanted = '']) => ({
            from: from.trim(),
            number: Number(number),
            todo: todo.trim(),
            wanted: wanted.trim(),
        }),
    );
}
