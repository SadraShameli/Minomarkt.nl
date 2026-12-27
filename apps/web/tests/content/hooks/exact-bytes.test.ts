import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import {
    keepExactSize,
    withExactBytes,
    writeExactBytes,
} from '~/content/hooks/exact-bytes';

const folder = mkdtempSync(path.join(tmpdir(), 'minomarkt-exact-'));
const file = path.join(folder, 'foto.webp');

async function save(context: object): Promise<unknown> {
    writeFileSync(file, 'opnieuw gemaakt');
    await writeExactBytes({
        collection: { upload: { staticDir: folder } },
        context,
        doc: { filename: 'foto.webp' },
    } as unknown as Parameters<typeof writeExactBytes>[0]);
    return keepExactSize({
        context,
        data: { filesize: 1 },
    } as unknown as Parameters<typeof keepExactSize>[0]);
}

afterAll(() => {
    rmSync(folder, { force: true, recursive: true });
});

describe('the exact bytes of a photo', () => {
    it('take the place of what Payload made of them', async () => {
        const data = await save(withExactBytes(Buffer.from('precies zo')));
        expect(readFileSync(file, 'utf8')).toBe('precies zo');
        expect(data).toEqual({ filesize: 10 });
    });

    it('leave an ordinary upload alone', async () => {
        const data = await save({});
        expect(readFileSync(file, 'utf8')).toBe('opnieuw gemaakt');
        expect(data).toEqual({ filesize: 1 });
    });
});
