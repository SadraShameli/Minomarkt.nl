import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { SHOP_FOLDER } from './missing.ts';

const LOCK = resolve(SHOP_FOLDER, '../.claude/final-round');

export class RoundProblem extends Error {}

export function checkRoundIsOpen(): void {
    if (!existsSync(LOCK)) {
        throw new RoundProblem(
            'De eindronde is nog dicht. Alleen de leider opent hem, als alles gebouwd is en de eigenaar ja zegt.',
        );
    }
}
