import {
    cpSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
    describeApplications,
    Place,
} from '../../../infra/release/applications.ts';
import { ImportFollower } from './follow-imports.ts';
import { ImageMap } from './image-map.ts';

const SHOP = resolve(import.meta.dirname, '../../..');
const SHOP_FILE = 'infra/docker/shop.Dockerfile';
const RENDER_FILE = 'infra/docker/render.Dockerfile';
const POSTGRES_FILE = 'infra/docker/postgres.Dockerfile';
const BUILD_STAGE = 'build';

const OUTSIDE_MEDUSA = /\/src\/(?:admin|start-data)\//;
const PROGRAM_FILE = /(?:^|[\s"'`/[])((?:[\w-]+\/)*[\w-]+\.(?:mjs|ts))\b/g;
const SCRIPT = /[\w-]+\.sh\b/g;
const MEDUSA_SCRIPT = /^\| `([\w-]+)` \|/gm;
const COPIED_BY_HAND = /\/usr\/local\/(?:bin|share)\/[\w./-]+/g;

const SHOP_STARTS = [
    'infra/docker/restart-watch.ts',
    'infra/release/step.ts',
    'apps/medusa/instrument.mts',
    'apps/medusa/medusa-config.ts',
    'apps/web/next.config.ts',
    'apps/web/src/content/tools/command.ts',
    'apps/web/src/payload.config.ts',
];
const RENDER_STARTS = [
    'apps/render/instrument.ts',
    'apps/render/src/server.ts',
    'apps/render/watch/check-shop.ts',
];
const POSTGRES_STARTS = ['infra/restore/compare.ts'];

function read(path: string): string {
    return readFileSync(join(SHOP, path), 'utf8');
}

function filesOf(pattern: string): readonly string[] {
    return [...new Bun.Glob(pattern).scanSync({ cwd: SHOP })].filter(
        (path) => !path.includes('node_modules'),
    );
}

function faultsOf(
    image: ImageMap,
    starts: readonly string[],
    shop = SHOP,
): readonly string[] {
    const follower = new ImportFollower(shop, image);
    for (const start of starts) {
        follower.follow(start);
    }
    return follower.faults;
}

function foundIn(text: string, pattern: RegExp): readonly string[] {
    return [...text.matchAll(pattern)].map(
        ([whole, part]) => part ?? whole,
    );
}

describe('every file that a program needs is in its image', () => {
    it('the site, Medusa, its worker and the step of a release', () => {
        const ofMedusa = filesOf('apps/medusa/src/**/*.{ts,tsx}').filter(
            (path) => !OUTSIDE_MEDUSA.test(path),
        );
        expect(ofMedusa.length).toBeGreaterThan(100);
        expect(
            faultsOf(new ImageMap(SHOP, SHOP_FILE), [
                ...SHOP_STARTS,
                ...ofMedusa,
            ]),
        ).toEqual([]);
    });

    it('the program for pictures, and the look at the shop', () => {
        expect(
            faultsOf(new ImageMap(SHOP, RENDER_FILE), RENDER_STARTS),
        ).toEqual([]);
    });

    it('the database', () => {
        expect(
            faultsOf(new ImageMap(SHOP, POSTGRES_FILE), POSTGRES_STARTS),
        ).toEqual([]);
    });

    it('what is built has all its sources', () => {
        const sources = filesOf('{apps,packages}/*/{scripts,src}/**/*.{ts,tsx}');
        expect(
            faultsOf(new ImageMap(SHOP, SHOP_FILE, BUILD_STAGE), sources),
        ).toEqual([]);
    });
});

describe('every start is one of those above', () => {
    const postgres = new ImageMap(SHOP, POSTGRES_FILE);
    const known = [
        ...[...SHOP_STARTS, ...RENDER_STARTS].map((path) =>
            path.replace(/\.mts$/, '.mjs'),
        ),
        ...POSTGRES_STARTS.flatMap((path) => postgres.placesOf(path)),
    ];
    const isKnown = (path: string) =>
        known.some((start) => start === path || start.endsWith(`/${path}`));

    it('in the Dockerfiles, the scripts and the second server', () => {
        const texts = [
            ...[SHOP_FILE, RENDER_FILE].map(
                (file) => read(file).split(/\nFROM /).at(-1) ?? '',
            ),
            ...filesOf('infra/{docker,postgres,postgres/first}/*.sh').map(read),
            read('infra/watch/compose.yaml'),
        ]
            .join('\n')
            .split('\n')
            .filter((line) => !line.startsWith('COPY '))
            .join('\n');
        const found = foundIn(texts, PROGRAM_FILE);
        expect(found).toContain('apps/render/src/server.ts');
        expect(found.filter((path) => !isKnown(path))).toEqual([]);
    });

    it('in the commands of the panel', () => {
        const commands = describeApplications(Place.Live).flatMap(
            ({ schedules, start }) => [
                start.join(' '),
                ...schedules.map(({ command }) => command),
            ],
        );
        const found = foundIn(commands.join('\n'), PROGRAM_FILE);
        expect(found).toContain('infra/release/step.ts');
        expect(found.filter((path) => !isKnown(path))).toEqual([]);
    });

    it('in the commands of Payload', () => {
        const { scripts } = JSON.parse(read('apps/web/package.json')) as {
            scripts: Record<string, string>;
        };
        const commands = Object.entries(scripts)
            .filter(([name]) => name.startsWith('content:'))
            .map(([, command]) => command);
        const found = foundIn(commands.join('\n'), PROGRAM_FILE);
        expect(found).toHaveLength(commands.length);
        expect(found.filter((path) => !isKnown(path))).toEqual([]);
    });

    it('in the guide for Medusa', () => {
        const table =
            /^\| `<name>` \|[^]*?\n\n/m.exec(read('infra/running.md'))?.[0] ??
            '';
        const names = foundIn(table, MEDUSA_SCRIPT);
        expect(names).toContain('after-restore');
        for (const name of names) {
            expect(existsSync(join(SHOP, `apps/medusa/src/scripts/${name}.ts`)))
                .toBe(true);
        }
    });
});

describe('every script that is named stands in an image', () => {
    const postgres = new ImageMap(SHOP, POSTGRES_FILE);
    const shop = new ImageMap(SHOP, SHOP_FILE);
    const scripts = filesOf('infra/{docker,postgres}/*.sh');
    const placesOf = (name: string) =>
        scripts
            .filter((path) => basename(path) === name)
            .flatMap((path) => [
                ...postgres.placesOf(path),
                ...shop.placesOf(path),
            ]);

    it('in the panel and the guide', () => {
        const commands = describeApplications(Place.Live).flatMap(
            ({ schedules, start }) => [
                ...start,
                ...schedules.map(({ command }) => command),
            ],
        );
        const named = new Set(
            foundIn([...commands, read('infra/running.md')].join('\n'), SCRIPT),
        );
        expect(named).toContain('photos.sh');
        expect([...named].filter((name) => placesOf(name).length === 0)).toEqual(
            [],
        );
    });

    it('in the scripts of the database', () => {
        const places = new Set(
            filesOf('infra/**/*').flatMap((path) => postgres.placesOf(path)),
        );
        const named = filesOf('infra/postgres/**/*.sh').flatMap((path) =>
            foundIn(read(path), COPIED_BY_HAND),
        );
        const missing = named.filter(
            (path) =>
                !places.has(path) &&
                !['/usr/local/bin/bun', '/usr/local/bin/restic'].includes(path),
        );
        expect(named).toContain('/usr/local/share/shop/compare.ts');
        expect(missing).toEqual([]);
    });
});

describe('the check itself', () => {
    let shop: string;
    const write = (path: string, text: string) => {
        mkdirSync(dirname(join(shop, path)), { recursive: true });
        writeFileSync(join(shop, path), text);
    };

    beforeAll(() => {
        shop = mkdtempSync(join(tmpdir(), 'shop-image-'));
        write('.dockerignore', '**/node_modules\ntests\n');
        write('package.json', '{ "name": "invented" }');
        write('infra/key.ts', 'export const KEY = 1;');
        write('infra/legal/privacy.html', 'Invented');
        write(
            'infra/release/step.ts',
            `import { join } from 'node:path';
import * as z from 'zod';
import type { Nothing } from './nothing.ts';
import { KEY } from '../key.ts';
const LEGAL = join(import.meta.dirname, '../legal');
console.log(KEY, LEGAL, z);`,
        );
        write('apps/web/package.json', '{ "name": "web" }');
        write(
            'apps/web/tsconfig.json',
            '{ "compilerOptions": { "paths": { "~/*": ["./src/*"] } } }',
        );
        write('apps/web/src/environment.ts', 'export const NAME = 1;');
        write(
            'apps/web/src/start.ts',
            `import { NAME } from '~/environment';
console.log(NAME);`,
        );
        write(
            'invented.Dockerfile',
            `FROM bun AS build
WORKDIR /shop
COPY . .

FROM bun
WORKDIR /shop
COPY --from=build /shop/infra/release ./infra/release
COPY --from=build --exclude=**/environment.ts /shop/apps/web/src ./apps/web/src
`,
        );
        cpSync(join(SHOP, 'node_modules/zod'), join(shop, 'node_modules/zod'), {
            dereference: true,
            recursive: true,
        });
    });

    afterAll(() => {
        rmSync(shop, { force: true, recursive: true });
    });

    it('names each thing that an image lacks', () => {
        const image = new ImageMap(shop, 'invented.Dockerfile');
        expect(
            faultsOf(
                image,
                ['infra/release/step.ts', 'apps/web/src/start.ts'],
                shop,
            ),
        ).toEqual([
            'apps/web/src/start.ts needs apps/web/src/environment.ts',
            'apps/web/src/start.ts needs apps/web/tsconfig.json',
            'infra/release/step.ts needs infra/key.ts',
            'infra/release/step.ts needs the package zod, which package.json does not bring into the image',
            'infra/release/step.ts reads infra/legal/privacy.html',
        ]);
    });
});
