import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { expect, it } from 'vitest';

const SOURCE = path.join(__dirname, '../../src');
const LONG_LOAD = 120_000;

const files = readdirSync(SOURCE, { encoding: 'utf8', recursive: true })
    .filter((name) => name.endsWith('.ts') && !name.startsWith('admin'))
    .filter((name) =>
        /\bcreateWorkflow[(<]/.test(
            readFileSync(path.join(SOURCE, name), 'utf8'),
        ),
    )
    .toSorted();

it('finds the workflows', () => {
    expect(files).toContain(path.join('workflows', 'orders', 'follow-move.ts'));
});

it.each(files)(
    '%s puts its workflow together',
    async (name) => {
        await expect(import(path.join(SOURCE, name))).resolves.toBeDefined();
    },
    LONG_LOAD,
);
