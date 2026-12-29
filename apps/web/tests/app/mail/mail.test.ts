import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { ProblemCode } from '@minomarkt/shared/problems';
import { WEB_FOLDER } from '@minomarkt/web/tests/folders';
import sharp from 'sharp';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET as readExtendedLetters } from '~/app/mail/gabarito-latin-ext.woff2/route';
import { GET as readLetters } from '~/app/mail/gabarito-latin.woff2/route';
import { GET as readLogo } from '~/app/mail/logo.png/route';

const DRAWING =
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="200"><rect width="300" height="200"/></svg>';

const { captureError, folder, keepAs, readSettings } = vi.hoisted(() => ({
    captureError: vi.fn(),
    folder: { path: '' },
    keepAs: vi.fn(),
    readSettings: vi.fn(),
}));

folder.path = mkdtempSync(path.join(tmpdir(), 'mail-logo-'));

vi.mock('~/environment', () => ({
    environment: {
        get MEDIA_FOLDER() {
            return folder.path;
        },
    },
}));
vi.mock('@minomarkt/observability/logger', async (load) => ({
    ...(await load<object>()),
    captureError,
}));
vi.mock('next/server', () => ({ connection: () => Promise.resolve() }));
vi.mock('next/cache', () => ({
    cacheLife: vi.fn(),
    unstable_cache: (
        read: () => Promise<unknown>,
        name: string[],
        keeping: object,
    ) => {
        keepAs(name, keeping);
        return read;
    },
}));
vi.mock('~/server/shop', () => ({ readSettings }));

function withLogo(address: string | null) {
    const logo =
        address === null ? null : { address, alternativeText: '', id: '1' };
    readSettings.mockResolvedValue({ company: { logo } });
}

beforeEach(() => {
    vi.spyOn(process, 'cwd').mockReturnValue(WEB_FOLDER);
});

afterAll(() => {
    rmSync(folder.path, { recursive: true });
});

describe('the logo of the mails', () => {
    it('is a PNG with a clear ground, also from a drawing', async () => {
        writeFileSync(path.join(folder.path, 'het logo.svg'), DRAWING);
        withLogo('/api/media/file/het%20logo.svg');
        const answer = await readLogo();
        const logo = await sharp(await answer.arrayBuffer()).metadata();
        expect(answer.headers.get('content-type')).toBe('image/png');
        expect(logo).toMatchObject({
            format: 'png',
            hasAlpha: true,
            width: 300,
        });
        expect(keepAs).toHaveBeenLastCalledWith(
            ['logo of the mails', '/api/media/file/het%20logo.svg'],
            { revalidate: 86_400, tags: ['content'] },
        );
    });

    it('is not there without a logo in the settings', async () => {
        withLogo(null);
        expect((await readLogo()).status).toBe(404);
    });

    it('says that the shop does not answer', async () => {
        readSettings.mockResolvedValue({ code: ProblemCode.Busy, values: {} });
        expect((await readLogo()).status).toBe(503);
    });
});

describe('the letters of the mails', () => {
    it.each([
        ['of most languages', readLetters],
        ['of Polish and Turkish', readExtendedLetters],
    ])('%s: for every mail program, kept for a year', async (_, read) => {
        const answer = await read();
        const start = new Uint8Array(await answer.arrayBuffer()).slice(0, 4);
        expect(new TextDecoder().decode(start)).toBe('wOF2');
        expect(answer.headers.get('access-control-allow-origin')).toBe('*');
        expect(answer.headers.get('cache-control')).toContain('31536000');
    });

    it('tell what is wrong before Next.js takes the words away', async () => {
        vi.spyOn(process, 'cwd').mockReturnValue(folder.path);
        await expect(readLetters()).rejects.toThrow('ENOENT');
        expect(captureError).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ code: 'ENOENT' }),
            { tag: 'mail-letters' },
        );
    });
});
