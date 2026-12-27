import { $ } from 'bun';

import { RoundProblem } from './lock.ts';
import { SHOP_FOLDER } from './missing.ts';

export const COMMIT_SETTING = 'FINAL_ROUND_COMMIT';

export async function readCommit(): Promise<string> {
    const given = process.env[COMMIT_SETTING];
    if (given) {
        return given;
    }
    const head = await $`git rev-parse HEAD`.cwd(SHOP_FOLDER).quiet().text();
    return head.trim();
}

export async function readCleanCommit(): Promise<string> {
    const changed = await $`git status --porcelain -- .`
        .cwd(SHOP_FOLDER)
        .quiet()
        .text();
    if (changed.trim() !== '') {
        throw new RoundProblem(
            'Er staan wijzigingen in shop/ die nog niet zijn vastgelegd. Leg ze eerst vast, anders hoort de uitslag bij geen enkele versie.',
        );
    }
    return readCommit();
}
