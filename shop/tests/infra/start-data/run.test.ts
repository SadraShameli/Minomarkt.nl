import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { ShopMode } from '@minomarkt/shared/mode';
import { afterEach, beforeEach, expect, it } from 'vitest';

import type { Work } from '../../../infra/local/processes.ts';
import {
    findLoaders,
    loadStartData,
} from '../../../infra/start-data/run.ts';

const MEDUSA = 'apps/medusa/src/start-data';
const WEB = 'apps/web/src/content/start-data';
const settings = { SHOP_MODE: ShopMode.Local };

let shop: string;
let done: string[];

async function run({ name }: Work): Promise<string> {
    done.push(name);
    return 'info: klaar\n';
}

beforeEach(async () => {
    done = [];
    shop = await mkdtemp(join(tmpdir(), 'shop-start-data-'));
    for (const file of [
        `${MEDUSA}/150-orders.ts`,
        `${MEDUSA}/020-catalogue.ts`,
        `${MEDUSA}/040-staff.ts`,
        `${MEDUSA}/sign-in.ts`,
        `${WEB}/020-content.ts`,
        `${WEB}/010-photos.ts`,
    ]) {
        await mkdir(join(shop, file, '..'), { recursive: true });
        await writeFile(join(shop, file), '');
    }
});

afterEach(() => rm(shop, { force: true, recursive: true }));

it('loads the files of both apps in order of their number', async () => {
    await loadStartData({ isEmptyShop: false, run, settings, shop });

    expect(done).toEqual([
        'web-010-photos',
        'medusa-020-catalogue',
        'web-020-content',
        'medusa-040-staff',
        'medusa-150-orders',
    ]);
});

it('starts each file with the command of its app', async () => {
    const works: Work[] = [];
    await loadStartData({
        isEmptyShop: false,
        run: async (work) => {
            works.push(work);
            return '';
        },
        settings,
        shop,
    });

    expect(works[0]).toMatchObject({
        command: [
            'bun',
            '--bun',
            'payload',
            'run',
            '--disable-transpile',
            './src/content/start-data/010-photos.ts',
        ],
        folder: join(shop, 'apps/web'),
        settings,
    });
    expect(works[1]).toMatchObject({
        command: [
            'bun',
            '--bun',
            'medusa',
            'exec',
            './src/start-data/020-catalogue.ts',
        ],
        folder: join(shop, 'apps/medusa'),
    });
});

it('names what is not there yet and goes on', async () => {
    const { missing } = await loadStartData({
        isEmptyShop: false,
        run,
        settings,
        shop,
    });

    expect(missing).toContainEqual({ app: 'medusa', name: '110-terms' });
    expect(missing).toContainEqual({ app: 'web', name: '030-pages' });
    expect(missing).not.toContainEqual({ app: 'medusa', name: '150-orders' });
    expect(done).toHaveLength(5);
});

it('loads a new file that nobody expected', async () => {
    await writeFile(join(shop, MEDUSA, '060-extra.ts'), '');

    expect(findLoaders(shop).ready).toContainEqual({
        app: 'medusa',
        name: '060-extra',
    });
});

it('gives an empty shop only its staff', async () => {
    const { missing } = await loadStartData({
        isEmptyShop: true,
        run,
        settings,
        shop,
    });

    expect(done).toEqual(['medusa-040-staff']);
    expect(missing).toEqual([]);
});

it('passes on what a file had to skip', async () => {
    const { skipped } = await loadStartData({
        isEmptyShop: true,
        run: () =>
            Promise.resolve('info: begin\nwarn: Overgeslagen: de rollen\n'),
        settings,
        shop,
    });

    expect(skipped).toEqual(['de rollen']);
});

it('stops at a file that fails', async () => {
    const loading = loadStartData({
        isEmptyShop: false,
        run: async (work) => {
            await run(work);
            throw new Error('mislukt');
        },
        settings,
        shop,
    });

    await expect(loading).rejects.toThrow('mislukt');
    expect(done).toEqual(['web-010-photos']);
});

it('refuses the live shop', async () => {
    const loading = loadStartData({
        isEmptyShop: false,
        run,
        settings: { SHOP_MODE: ShopMode.Live },
        shop,
    });

    await expect(loading).rejects.toThrow('echte winkel');
    expect(done).toEqual([]);
});

it('finds the loaders of this part in the real shop', () => {
    const names = findLoaders().ready.map(({ name }) => name);

    expect(names).toEqual(
        expect.arrayContaining([
            '020-catalogue',
            '030-customers',
            '040-staff',
        ]),
    );
});
