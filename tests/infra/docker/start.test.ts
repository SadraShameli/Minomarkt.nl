import { spawnSync } from 'node:child_process';
import {
    chmodSync,
    cpSync,
    mkdirSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    realpathSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const scripts = resolve(import.meta.dirname, '../../../infra/docker');
const VERSION = '20300102-030405';
const PRETEND_BUN = `#!/usr/bin/env bash
printf '%s\\n' "$PWD" "$SHOP_PROGRAM" "\${PORT:-}" "\${WORKER_MODE:-}" "$SHOP_COMMIT" "\${NEXT_DEPLOYMENT_ID:-}" "$*"
`;

let shop: string;

function start(...words: readonly string[]) {
    return spawnSync('bash', [join(shop, 'infra/docker/start.sh'), ...words], {
        encoding: 'utf8',
        env: {
            NODE_ENV: 'production',
            PATH: `${join(shop, 'programs')}:${process.env.PATH ?? ''}`,
            SHOP_STATE: join(shop, 'state'),
        },
    });
}

function readState(): string {
    return readFileSync(join(shop, 'state/program'), 'utf8');
}

beforeEach(() => {
    shop = realpathSync(mkdtempSync(join(tmpdir(), 'shop-start-')));
    for (const folder of [
        'apps/medusa/.medusa/server',
        'apps/web',
        'infra/docker',
        'programs',
    ]) {
        mkdirSync(join(shop, folder), { recursive: true });
    }
    for (const name of ['remember.sh', 'start-render.sh', 'start.sh']) {
        cpSync(join(scripts, name), join(shop, 'infra/docker', name));
    }
    writeFileSync(join(shop, 'version'), VERSION);
    writeFileSync(join(shop, 'programs/bun'), PRETEND_BUN);
    chmodSync(join(shop, 'programs/bun'), 0o755);
});

afterEach(() => {
    rmSync(shop, { recursive: true });
});

describe('the start of the shop image', () => {
    it.each([
        ['web', 'apps/web', '3000', '', 'web/node_modules/.bin/next', ''],
        [
            'medusa',
            'apps/medusa/.medusa/server',
            '9000',
            'server',
            'medusa/node_modules/.bin/medusa',
            'instrument.mjs',
        ],
        [
            'worker',
            'apps/medusa/.medusa/server',
            '9000',
            'worker',
            'medusa/node_modules/.bin/medusa',
            'instrument.mjs',
        ],
    ])(
        'starts %s with the watcher first',
        (program, folder, port, mode, command, reports) => {
            const second = reports && `--preload ${shop}/${folder}/${reports} `;
            expect(start(program).stdout.split('\n')).toEqual([
                join(shop, folder),
                program,
                port,
                mode,
                VERSION,
                VERSION,
                `--bun --preload ${shop}/infra/docker/restart-watch.ts ${second}${shop}/apps/${command} start`,
                '',
            ]);
        },
    );

    it('tells the health check who it is and forgets how it was before', () => {
        mkdirSync(join(shop, 'state'));
        for (const name of ['alive', 'failures', 'looked']) {
            writeFileSync(join(shop, 'state', name), '');
        }
        start('web');
        expect(readState()).toMatch(
            /^PROGRAM_ID=\d+\nPORT=3000\nSHOP_PROGRAM=web\n$/,
        );
        expect(readdirSync(join(shop, 'state')).sort()).toEqual([
            'looked',
            'program',
        ]);
    });

    it('starts render with the same marks', () => {
        const { stdout } = spawnSync(
            'bash',
            [join(shop, 'infra/docker/start-render.sh')],
            {
                encoding: 'utf8',
                env: {
                    NODE_ENV: 'production',
                    PATH: `${join(shop, 'programs')}:${process.env.PATH ?? ''}`,
                    SHOP_PROGRAM: 'render',
                    SHOP_STATE: join(shop, 'state'),
                },
            },
        );
        expect(stdout).toContain(VERSION);
        expect(stdout).toContain('apps/render/src/server.ts');
        expect(readState()).toContain('SHOP_PROGRAM=render');
    });

    it.each([[[]], [['render']]])('refuses %j', (words) => {
        const { status, stderr } = start(...words);
        expect(status).toBe(1);
        expect(stderr).toContain('web, medusa or worker');
    });
});
