import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, expect, it } from 'vitest';

import { loadNamedFiles } from '../../src/lib/load-folder.ts';

let folder: string;

beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'load-folder-'));
});

afterEach(() => rm(folder, { recursive: true }));

it('loads a file without a default export as nothing', async () => {
    await writeFile(join(folder, 'part.js'), 'exports.default = 7;');
    await writeFile(join(folder, 'helper.js'), 'exports.help = 1;');
    expect(await loadNamedFiles(folder)).toEqual([
        { name: 'helper', value: undefined },
        { name: 'part', value: 7 },
    ]);
});
