import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { SOURCE_FOLDER } from '@minomarkt/medusa/tests/folders';
import { expect, it } from 'vitest';

const LONG_LOAD = 120_000;

const files = readdirSync(SOURCE_FOLDER, { encoding: 'utf8', recursive: true })
    .filter((name) => name.endsWith('.ts') && !name.startsWith('admin'))
    .filter((name) =>
        /\bcreateWorkflow[(<]/.test(
            readFileSync(path.join(SOURCE_FOLDER, name), 'utf8'),
        ),
    )
    .toSorted();

it('finds the workflows', () => {
    expect(files).toContain(path.join('workflows', 'orders', 'follow-move.ts'));
});

it.each(files)(
    '%s puts its workflow together',
    async (name) => {
        await expect(
            import(path.join(SOURCE_FOLDER, name)),
        ).resolves.toBeDefined();
    },
    LONG_LOAD,
);
