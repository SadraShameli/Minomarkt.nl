import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

import { z } from 'zod';

import { readMode, ShopMode } from '@minomarkt/shared/mode';
import {
    PUBLISHABLE_KEY_QUESTION,
    PUBLISHABLE_KEY_SETTING,
} from './publishable-key.ts';
import { Program, StepCommand } from './applications.ts';

const SHOP = resolve(import.meta.dirname, '../..');
export const WORKER_STATE_KEY = 'state:worker';
const WORKER_STATE_SECONDS = 3 * 60;
const ANSWER_MILLISECONDS = 15_000;
const PAGE_MILLISECONDS = 30_000;
const LONGEST_ASK = 8 * 60_000;
const TIME_BETWEEN_QUESTIONS = 3_000;
const PAGES_AT_ONCE = 4;
const PAGES_FOR_ORDERING = ['/', '/producten/', '/cart/', '/afrekenen/'];
const PAGE_ADDRESS = /^\/(?:pakketten|product|product-category)\/[^/]+\/$/;

const settingsSchema = z.object({
    MEDUSA_URL: z.url(),
    REDIS_URL: z.url(),
    RENDER_URL: z.url(),
    SHOP_COMMIT: z.string().min(1),
    SITE_ADDRESS: z.url(),
    SITE_KEY: z.string().min(1),
    SITE_URL: z.url(),
});

type StepSettings = z.infer<typeof settingsSchema>;

const stateSchema = z.object({
    commit: z.string().nullable(),
    database: z.boolean().optional(),
    mode: z.enum(ShopMode),
    redis: z.boolean().optional(),
});

type State = z.infer<typeof stateSchema>;

class StepProblem extends Error {}

export function findFault(
    state: State,
    commit: string,
    mode: ShopMode,
): string | null {
    if (state.commit !== commit) {
        return 'it runs another commit';
    }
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
        cwd: resolve(SHOP, folder),
        env: {
            ...process.env,
            PGOPTIONS: '-c lock_timeout=5000',
            ...settings,
        },
        stdio: ['ignore', 'inherit', 'inherit'],
    });
    const [code] = await once(command, 'exit');
    if (code !== 0) {
        throw new StepProblem(`The tables of ${folder} did not change`);
    }
}

async function readPublishableKey(): Promise<string> {
    const { MEDUSA_DATABASE_URL } = z
        .object({ MEDUSA_DATABASE_URL: z.url() })
        .parse(process.env);
    await using medusa = new Bun.SQL(MEDUSA_DATABASE_URL, { max: 1 });
    const [found] = z
        .array(z.object({ token: z.string().regex(/^pk_\w+$/) }))
        .parse(await medusa.unsafe(PUBLISHABLE_KEY_QUESTION));
    if (found === undefined) {
        throw new StepProblem('Medusa made no publishable key');
    }
    return found.token;
}

async function makeDatabases(): Promise<void> {
    const { MEDUSA_DATABASE_URL, PAYLOAD_DATABASE_URL } = z
        .object({ MEDUSA_DATABASE_URL: z.url(), PAYLOAD_DATABASE_URL: z.url() })
        .parse(process.env);
    const name = new URL(PAYLOAD_DATABASE_URL).pathname.slice(1);
    await using server = new Bun.SQL(MEDUSA_DATABASE_URL, { max: 1 });
    const found = await server`
        SELECT 1 FROM pg_database WHERE datname = ${name}
    `;
    if (found.length === 0) {
        await server`CREATE DATABASE ${server(name)}`;
    }
}

async function changeTables(): Promise<void> {
    await makeDatabases();
    await run(
        'apps/medusa/.medusa/server',
        [
            resolve(SHOP, 'apps/medusa/node_modules/.bin/medusa'),
            'db:migrate',
            '--execute-safe-links',
        ],
        { WORKER_MODE: 'server' },
    );
    const publishableKey = await readPublishableKey();
    await run('apps/web', ['run', 'content:upgrade'], {
        [PUBLISHABLE_KEY_SETTING]: publishableKey,
        PAYLOAD_CONFIG_PATH: 'src/payload.config.ts',
    });
    console.log(`Publishable key: ${publishableKey}`);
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

function readState(
    program: string | undefined,
    settings: StepSettings,
    since: number,
): Promise<unknown> {
    switch (program) {
        case Program.Web:
            return readOverHttp(settings.SITE_URL, settings.SITE_KEY);
        case Program.Medusa:
            return readOverHttp(settings.MEDUSA_URL, settings.SITE_KEY);
        case Program.Render:
            return readOverHttp(settings.RENDER_URL, settings.SITE_KEY);
        case Program.Worker:
            return readOfWorker(settings.REDIS_URL, since);
        default:
            throw new StepProblem('Ask render, worker, medusa or web');
    }
}

async function ask(program: string | undefined): Promise<void> {
    const settings = readSettings();
    const mode = readMode();
    const since = Date.now();
    let fault = 'it does not answer';
    while (Date.now() - since < LONGEST_ASK) {
        try {
            const state = stateSchema.parse(
                await readState(program, settings, since),
            );
            const found = findFault(state, settings.SHOP_COMMIT, mode);
            if (found === null) {
                console.log(`${program} is good`);
                return;
            }
            fault = found;
            if (state.commit === settings.SHOP_COMMIT && state.mode !== mode) {
                break;
            }
        } catch (error) {
            fault =
                error instanceof StepProblem
                    ? error.message
                    : 'it does not answer';
        }
        await wait(TIME_BETWEEN_QUESTIONS);
    }
    throw new StepProblem(`${program}: ${fault}`);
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

async function lookAtShop(): Promise<void> {
    const open = pageOpener();
    for (const path of PAGES_FOR_ORDERING) {
        const { status } = await open(path);
        if (status >= 400) {
            throw new StepProblem(`${path} answers ${status}`);
        }
        console.log(`${path} is good`);
    }
}

async function openPages(): Promise<void> {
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
    const [command, program] = words;
    switch (command) {
        case StepCommand.ChangeTables:
            return changeTables();
        case StepCommand.LookAtShop:
            return lookAtShop();
        case StepCommand.OpenPages:
            return openPages();
        case 'ask':
            return ask(program);
        default:
            throw new StepProblem('This command does not exist');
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
