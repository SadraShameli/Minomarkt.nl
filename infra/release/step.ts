import { spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

import { readMode, ShopMode } from '@minomarkt/shared/mode';
import { z } from 'zod';

import { PUBLISHABLE_KEY_QUESTION } from './publishable-key.ts';

export const StepCommand = {
    ChangeTables: 'change-tables',
    Look: 'look',
    OpenPages: 'open-pages',
} as const;

export type StepCommand = (typeof StepCommand)[keyof typeof StepCommand];

const SHOP = path.resolve(import.meta.dirname, '../..');
export const WORKER_STATE_KEY = 'state:worker';
const WORKER_STATE_SECONDS = 3 * 60;
const ANSWER_MILLISECONDS = 15_000;
const PAGE_MILLISECONDS = 30_000;
const LONGEST_ASK = 3 * 60_000;
const TIME_BETWEEN_QUESTIONS = 3000;
const PAGES_AT_ONCE = 4;
const PAGE_ADDRESS = /^\/(?:pakketten|product|product-category)\/[^/]+\/$/;

const exitSchema = z.tuple([z.int().nullable()], z.unknown());

const settingsSchema = z.object({
    MEDUSA_URL: z.url(),
    REDIS_URL: z.url(),
    RENDER_URL: z.url(),
    SITE_ADDRESS: z.url(),
    SITE_KEY: z.string().min(1),
    SITE_URL: z.url(),
});

type StepSettings = z.infer<typeof settingsSchema>;

const stateSchema = z.object({
    database: z.boolean().optional(),
    mode: z.enum(ShopMode),
    redis: z.boolean().optional(),
});

type State = z.infer<typeof stateSchema>;

const keySettingsSchema = z.object({
    MEDUSA_DATABASE_URL: z.url(),
    MEDUSA_PUBLISHABLE_KEY: z
        .string()
        .regex(/^(?:pk_\w{32,})?$/)
        .default(''),
});

class StepProblem extends Error {}

export function findFault(state: State, mode: ShopMode): string | null {
    if (state.mode !== mode) {
        return `it runs in the mode ${state.mode}, the settings say ${mode}`;
    }
    if (state.database === false) {
        return 'its database does not answer';
    }
    return state.redis === false ? 'its Redis does not answer' : null;
}

export function readPagePaths(sitemap: string): readonly string[] {
    const paths = [...sitemap.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].flatMap(
        ([, address]) =>
            address !== undefined && URL.canParse(address)
                ? [new URL(address).pathname]
                : [],
    );
    return [...new Set(paths)].filter((path) => PAGE_ADDRESS.test(path));
}

function readSettings(): StepSettings {
    const result = settingsSchema.safeParse(process.env);
    if (!result.success) {
        const names = new Set(
            result.error.issues.map(({ path }) => path.join('.')),
        );
        throw new StepProblem(
            `Missing or wrong settings: ${[...names].join(', ')}`,
        );
    }
    return result.data;
}

async function run(
    folder: string,
    words: readonly string[],
    settings: Readonly<Record<string, string>>,
): Promise<void> {
    const command = spawn('bun', ['--bun', ...words], {
        cwd: path.resolve(SHOP, folder),
        env: {
            ...process.env,
            PGOPTIONS: '-c lock_timeout=5000',
            ...settings,
        },
        stdio: ['ignore', 'inherit', 'inherit'],
    });
    const [code] = exitSchema.parse(await once(command, 'exit'));
    if (code !== 0) {
        throw new StepProblem(`The tables of ${folder} did not change`);
    }
}

async function keepPublishableKey(): Promise<string> {
    const { MEDUSA_DATABASE_URL, MEDUSA_PUBLISHABLE_KEY: wanted } =
        keySettingsSchema.parse(process.env);
    await using medusa = new Bun.SQL(MEDUSA_DATABASE_URL, { max: 1 });
    const [found] = z
        .array(z.object({ token: z.string() }))
        .parse(await medusa.unsafe(PUBLISHABLE_KEY_QUESTION));
    if (found === undefined) {
        throw new StepProblem('Medusa made no publishable key');
    }
    if (wanted === '' || wanted === found.token) {
        return found.token;
    }
    await medusa`
        UPDATE api_key
        SET token = ${wanted},
            redacted = ${`${wanted.slice(0, 6)}***${wanted.slice(-3)}`},
            updated_at = now()
        WHERE token = ${found.token}
    `;
    return wanted;
}

async function makeDatabases(): Promise<void> {
    const { MEDUSA_DATABASE_URL, PAYLOAD_DATABASE_URL } = z
        .object({ MEDUSA_DATABASE_URL: z.url(), PAYLOAD_DATABASE_URL: z.url() })
        .parse(process.env);
    const name = new URL(PAYLOAD_DATABASE_URL).pathname.slice(1);
    await using server = new Bun.SQL(MEDUSA_DATABASE_URL, { max: 1 });
    const found = z.array(z.unknown()).parse(
        await server`
            SELECT 1 FROM pg_database WHERE datname = ${name}
        `,
    );
    if (found.length === 0) {
        await server`CREATE DATABASE ${server(name)}`;
    }
}

async function changeTables(): Promise<void> {
    await makeDatabases();
    await run(
        'apps/medusa/.medusa/server',
        [
            path.resolve(SHOP, 'apps/medusa/node_modules/.bin/medusa'),
            'db:migrate',
            '--execute-safe-links',
        ],
        { WORKER_MODE: 'server' },
    );
    await run('apps/web', ['run', 'content:upgrade'], {
        MEDUSA_PUBLISHABLE_KEY: await keepPublishableKey(),
        PAYLOAD_CONFIG_PATH: 'src/payload.config.ts',
    });
}

async function readOverHttp(
    address: string,
    siteKey: string,
): Promise<unknown> {
    const answer = await fetch(new URL('/internal/state', address), {
        headers: { 'x-site-key': siteKey },
        redirect: 'error',
        signal: AbortSignal.timeout(ANSWER_MILLISECONDS),
    });
    if (!answer.ok) {
        throw new StepProblem(`it answers ${answer.status}`);
    }
    return answer.json();
}

async function readOfWorker(address: string, since: number): Promise<unknown> {
    const redis = new Bun.RedisClient(address, {
        autoReconnect: false,
        connectionTimeout: ANSWER_MILLISECONDS,
        enableOfflineQueue: false,
    });
    try {
        await redis.connect();
        const [text, secondsLeft] = await Promise.all([
            redis.get(WORKER_STATE_KEY),
            redis.ttl(WORKER_STATE_KEY),
        ]);
        const secondsWaited = (Date.now() - since) / 1000;
        if (
            text === null ||
            WORKER_STATE_SECONDS - secondsLeft > secondsWaited
        ) {
            throw new StepProblem('it wrote no new note yet');
        }
        return JSON.parse(text);
    } finally {
        redis.close();
    }
}

async function ask(
    name: string,
    mode: ShopMode,
    read: () => Promise<unknown>,
): Promise<void> {
    const end = Date.now() + LONGEST_ASK;
    let fault: string | null = 'it does not answer';
    while (fault !== null && Date.now() < end) {
        try {
            fault = findFault(stateSchema.parse(await read()), mode);
        } catch (error) {
            fault =
                error instanceof StepProblem
                    ? error.message
                    : 'it does not answer';
        }
        if (fault !== null) {
            await wait(TIME_BETWEEN_QUESTIONS);
        }
    }
    if (fault !== null) {
        throw new StepProblem(`${name}: ${fault}`);
    }
    console.log(`${name} is good`);
}

async function askPrograms(): Promise<void> {
    const { MEDUSA_URL, REDIS_URL, RENDER_URL, SITE_KEY, SITE_URL } =
        readSettings();
    const mode = readMode();
    const since = Date.now();
    await Promise.all([
        ask('render', mode, () => readOverHttp(RENDER_URL, SITE_KEY)),
        ask('medusa', mode, () => readOverHttp(MEDUSA_URL, SITE_KEY)),
        ask('web', mode, () => readOverHttp(SITE_URL, SITE_KEY)),
        ask('worker', mode, () => readOfWorker(REDIS_URL, since)),
    ]);
}

function pageOpener(): (path: string) => Promise<Response> {
    const settings = readSettings();
    const headers = {
        'x-forwarded-host': new URL(settings.SITE_ADDRESS).host,
        'x-forwarded-proto': 'https',
    };
    return (path) =>
        fetch(new URL(path, settings.SITE_URL), {
            headers,
            redirect: 'manual',
            signal: AbortSignal.timeout(PAGE_MILLISECONDS),
        });
}

async function emptyKeptPages(): Promise<void> {
    const { SITE_KEY, SITE_URL } = readSettings();
    const answer = await fetch(new URL('/internal/refresh', SITE_URL), {
        body: JSON.stringify({ all: true }),
        headers: {
            'content-type': 'application/json',
            'x-site-key': SITE_KEY,
        },
        method: 'POST',
        signal: AbortSignal.timeout(ANSWER_MILLISECONDS),
    });
    if (!answer.ok) {
        throw new StepProblem(
            `The kept pages stay: web answers ${answer.status}`,
        );
    }
}

async function openPages(): Promise<void> {
    await emptyKeptPages();
    const open = pageOpener();
    const sitemap = await open('/sitemap.xml');
    const paths = sitemap.ok ? readPagePaths(await sitemap.text()) : [];
    if (paths.length === 0) {
        throw new StepProblem('The sitemap names no dish, package or category');
    }
    const waiting = [...paths];
    const openNext = async (): Promise<void> => {
        for (
            let path = waiting.shift();
            path !== undefined;
            path = waiting.shift()
        ) {
            const isGood = await open(path).then(
                async (answer) => {
                    await answer.arrayBuffer();
                    return answer.ok;
                },
                () => false,
            );
            if (!isGood) {
                console.log(`Page failed: ${path}`);
            }
        }
    };
    await Promise.all(Array.from({ length: PAGES_AT_ONCE }, openNext));
}

async function runCommand(words: readonly string[]): Promise<void> {
    const [command = ''] = words;
    switch (command) {
        case StepCommand.ChangeTables: {
            return changeTables();
        }
        case StepCommand.Look: {
            return askPrograms();
        }
        case StepCommand.OpenPages: {
            return openPages();
        }
        default: {
            throw new StepProblem('This command does not exist');
        }
    }
}

if (import.meta.main) {
    try {
        await runCommand(process.argv.slice(2));
    } catch (error) {
        console.error(
            error instanceof StepProblem
                ? error.message
                : 'Something unexpected went wrong',
        );
        process.exitCode = 1;
    }
}
