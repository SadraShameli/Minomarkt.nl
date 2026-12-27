import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, expect, it } from 'vitest';

import { loadFolder } from '~/lib/load-folder';

let folder: string;

beforeEach(async () => {
    folder = await mkdtemp(path.join(tmpdir(), 'load-folder-'));
});

afterEach(() => rm(folder, { recursive: true }));

it('loads a file without a default export as nothing', async () => {
    await writeFile(
        path.join(folder, 'part.js'),
        'exports.default = { seven: 7 };',
    );
    await writeFile(path.join(folder, 'helper.js'), 'exports.help = 1;');
    expect(await loadFolder(folder)).toEqual([undefined, { seven: 7 }]);
});
