import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, expect, it } from 'vitest';

import {
    keepSettings,
    prepareSettings,
    readKept,
} from '../../../infra/local/settings.ts';

let folder: string;
let file: string;

beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'shop-settings-'));
    file = join(folder, '.env.local');
});

afterEach(() => rm(folder, { force: true, recursive: true }));

it('makes the same settings the second time', async () => {
    const first = await prepareSettings(file);

    expect(await prepareSettings(file)).toEqual(first);
    expect(readKept(file)).toEqual(first);
});

it('keeps the file for its owner only', async () => {
    await prepareSettings(file);

    expect((await stat(file)).mode & 0o777).toBe(0o600);
});

it('makes long keys that all differ', async () => {
    const settings = await prepareSettings(file);
    const keys = [
        settings.ALTCHA_SECRET,
        settings.COOKIE_SECRET,
        settings.JWT_SECRET,
        settings.MFA_ENCRYPTION_KEY,
        settings.PAYLOAD_SECRET,
        settings.PERSON_KEY,
        settings.SETTINGS_KEY,
        settings.SITE_KEY,
    ];

    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.every((key) => key.length >= 32)).toBe(true);
});

it('lets the addresses follow a new port', async () => {
    const first = await prepareSettings(file);
    const text = await readFile(file, 'utf8');
    await writeFile(file, text.replace(/^SITE_PORT=.*\n/m, ''));

    const second = await prepareSettings(file);

    expect(second.SITE_URL).toBe(`http://127.0.0.1:${second.SITE_PORT}`);
    expect(second.SITE_KEY).toBe(first.SITE_KEY);
    expect(second.MEDUSA_URL).toBe(first.MEDUSA_URL);
});

it('leaves other lines of the file alone', async () => {
    await writeFile(file, '# eigen regel\nEIGEN="a b"\nSITE_KEY=oud');

    await keepSettings({ SHOP_MODE: 'local', SITE_KEY: 'n$&w' }, file);

    expect(await readFile(file, 'utf8')).toBe(
        '# eigen regel\nEIGEN="a b"\nSITE_KEY=n$&w\nSHOP_MODE=local\n',
    );
});

it('sees an empty setting as missing', async () => {
    await writeFile(file, 'SITE_KEY=\n');

    expect(readKept(file)).toEqual({});
});
