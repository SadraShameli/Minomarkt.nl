import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { expect, test } from '../fixtures/shop.ts';

interface UnitTest {
    readonly file: string;
    readonly scenario: string;
    readonly title: string;
}

export function heldByUnitTests(unitTests: readonly UnitTest[]): void {
    for (const { file, scenario, title } of unitTests) {
        test(`${scenario} is held by "${title}"`, async () => {
            const path = new URL(`../../../${file}`, import.meta.url);
            expect(await readFile(fileURLToPath(path), 'utf8')).toContain(
                title,
            );
        });
    }
}
