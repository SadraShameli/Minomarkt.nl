import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';

import { MollieStore } from '../../../../infra/local/mollie/store.ts';

let folder: string;

beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'pretend-mollie-store-'));
});

afterEach(() => {
    rmSync(folder, { force: true, recursive: true });
});

it('starts again after an answer without a body', () => {
    const file = join(folder, 'mollie.json');
    new MollieStore(file).keepAnswer({
        body: undefined,
        key: 'invented-key',
        request: '{}',
        status: 204,
    });
    expect(
        new MollieStore(file).keptAnswer('invented-key', '{}'),
    ).toMatchObject({ status: 204 });
});
