import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, it } from 'vitest';

const SOURCE = join(import.meta.dirname, '../../src');
const LONG_LOAD = 120_000;

const files = readdirSync(SOURCE, { encoding: 'utf8', recursive: true })
    .filter((name) => name.endsWith('.ts') && !name.startsWith('admin'))
    .filter((name) =>
        /\bcreateWorkflow[(<]/.test(
            readFileSync(join(SOURCE, name), 'utf8'),
        ),
    )
    .toSorted();

it('finds the workflows', () => {
    expect(files).toContain(join('workflows', 'orders', 'follow-move.ts'));
});

it.each(files)(
    '%s puts its workflow together',
    async (name) => {
        await expect(import(join(SOURCE, name))).resolves.toBeDefined();
    },
    LONG_LOAD,
);
