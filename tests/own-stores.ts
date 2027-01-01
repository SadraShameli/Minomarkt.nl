import { constants } from 'node:fs';
import { cp, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { localAddress, readSetting } from './e2e/fixtures/settings.ts';

const WITH_DATA = '--with-data';
const DATA = ['MEDUSA_DATABASE_URL', 'PAYLOAD_DATABASE_URL'] as const;
const PROGRAMS = [
    '/opt/homebrew/opt/postgresql@19/bin',
    '/usr/lib/postgresql/19/bin',
    process.env.PATH,
].join(path.delimiter);
const SAME_ORDER_AS_COMPOSE = [
    '--encoding=UTF8',
    '--locale=C',
    '--locale-provider=builtin',
    '--builtin-locale=C.UTF-8',
];
const NOTHING_TO_LOSE = ['fsync', 'full_page_writes', 'synchronous_commit'];
const MOST_CONNECTIONS = 300;
const STARTS_WITHIN_MS = 15_000;

function find(program: string): string {
    const found = Bun.which(program, { PATH: PROGRAMS });
    if (found === null) {
        throw new Error(
            `${program} is missing. Install PostgreSQL 19 and Redis: docs/testing.md.`,
        );
    }
    return found;
}

function start(program: string, args: readonly string[]) {
    return Bun.spawn([find(program), ...args], {
        stderr: 'pipe',
        stdin: 'ignore',
        stdout: 'ignore',
    });
}

async function run(program: string, args: readonly string[]): Promise<void> {
    const work = start(program, args);
    const said = await new Response(work.stderr).text();
    if ((await work.exited) !== 0) {
        throw new Error(`${program} failed: ${said}`);
    }
}

function freePort(): number {
    const server = Bun.listen({
        hostname: '127.0.0.1',
        port: 0,
        socket: { data: () => undefined },
    });
    const { port } = server;
    server.stop();
    return port;
}

async function answers(ask: () => Promise<unknown>): Promise<void> {
    const until = performance.now() + STARTS_WITHIN_MS;
    for (;;) {
        try {
            await ask();
            return;
        } catch (error) {
            if (performance.now() > until) {
                throw error;
            }
            await Bun.sleep(50);
        }
    }
}

async function startPostgres(folder: string) {
    const port = freePort();
    const { username } = localAddress('MEDUSA_DATABASE_URL');
    const place = path.join(folder, 'postgres');
    await run('initdb', [
        ...SAME_ORDER_AS_COMPOSE,
        '--auth=trust',
        '--no-sync',
        `--pgdata=${place}`,
        `--username=${username}`,
    ]);
    const settings = [
        ...NOTHING_TO_LOSE.map((name) => `${name}=off`),
        `max_connections=${MOST_CONNECTIONS}`,
        'listen_addresses=127.0.0.1',
        'unix_socket_directories=',
    ];
    const program = start('postgres', [
        '-D',
        place,
        '-p',
        String(port),
        ...settings.flatMap((setting) => ['-c', setting]),
    ]);
    const addressOf = (name: string): string =>
        `postgresql://${username}@127.0.0.1:${port}/${name}`;
    await answers(async () => {
        await using sql = new Bun.SQL(addressOf('postgres'), { max: 1 });
        await sql`select 1`;
    });
    return { addressOf, program };
}

async function startRedis(folder: string) {
    const port = freePort();
    const program = start('redis-server', [
        '--bind',
        '127.0.0.1',
        '--dir',
        folder,
        '--port',
        String(port),
        '--save',
        '',
    ]);
    const address = `redis://127.0.0.1:${port}`;
    await answers(async () => {
        const redis = new Bun.RedisClient(address);
        try {
            await redis.ping();
        } finally {
            redis.close();
        }
    });
    return { address, program };
}

async function copyData(
    setting: (typeof DATA)[number],
    folder: string,
    addressOf: (name: string) => string,
): Promise<readonly [string, string]> {
    const source = localAddress(setting);
    const name = decodeURIComponent(source.pathname.slice(1));
    const copy = path.join(folder, name);
    await run('pg_dump', [
        '--format=directory',
        '--jobs=4',
        '--no-acl',
        '--no-owner',
        '--no-sync',
        '--compress=none',
        `--file=${copy}`,
        source.href,
    ]);
    await run('createdb', ['--maintenance-db', addressOf('postgres'), name]);
    await run('pg_restore', [
        '--jobs=4',
        '--no-acl',
        '--no-owner',
        `--dbname=${addressOf(name)}`,
        copy,
    ]);
    return [setting, addressOf(name)];
}

async function copyShop(
    folder: string,
    addressOf: (name: string) => string,
): Promise<Record<string, string>> {
    const media = path.join(folder, 'media');
    const [databases] = await Promise.all([
        Promise.all(
            DATA.map((setting) => copyData(setting, folder, addressOf)),
        ),
        cp(readSetting('MEDIA_FOLDER'), media, {
            mode: constants.COPYFILE_FICLONE,
            recursive: true,
        }),
    ]);
    return { ...Object.fromEntries(databases), MEDIA_FOLDER: media };
}

const [first = '', ...rest] = process.argv.slice(2);
const hasData = first === WITH_DATA;
const command = hasData ? rest : [first, ...rest];
const folder = await mkdtemp(path.join(tmpdir(), 'mino-tests-'));
const stores: { readonly kill: () => void; readonly exited: unknown }[] = [];
try {
    const [postgres, redis] = await Promise.all([
        startPostgres(folder),
        startRedis(folder),
    ]);
    stores.push(postgres.program, redis.program);
    const messages = path.join(folder, 'messages');
    await mkdir(messages);
    const work = Bun.spawn(command, {
        env: {
            ...process.env,
            GATE_FOLDER: folder,
            MEDUSA_DATABASE_URL: postgres.addressOf('postgres'),
            MESSAGES_FOLDER: messages,
            REDIS_URL: redis.address,
            ...(hasData && (await copyShop(folder, postgres.addressOf))),
        },
        stdio: ['inherit', 'inherit', 'inherit'],
    });
    for (const signal of ['SIGINT', 'SIGTERM'] as const) {
        process.on(signal, () => work.kill(signal));
    }
    process.exitCode = await work.exited;
} finally {
    for (const store of stores) {
        store.kill();
    }
    await Promise.all(stores.map(({ exited }) => exited));
    await rm(folder, { force: true, recursive: true });
}
