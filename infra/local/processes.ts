import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import {
    closeSync,
    existsSync,
    openSync,
    readFileSync,
    renameSync,
} from 'node:fs';
import { readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { stripVTControlCharacters } from 'node:util';

import { z } from 'zod';

import { KEPT_FOLDER, keptFolder } from './kept.ts';

const SHOP_FOLDER = `${path.dirname(KEPT_FOLDER)}/`;
const LONGEST_STOP = 20_000;
const TIME_BETWEEN_LOOKS = 100;
const SHOWN_LINES = 8;
export const ALIVE_PATH = '/internal/alive';
const NOISE = new RegExp(
    `^\\s*$|^\\s+at |^\\s*(?:info|http):|\\bts-node\\b|${ALIVE_PATH}`,
);
const FILE = path.join(KEPT_FOLDER, 'processes.json');
const FAILED_LOG = /-mislukt-\d+\.log$/;

const rememberedSchema = z.array(
    z.object({ pid: z.int().positive(), startedAt: z.string() }),
);

type Remembered = z.infer<typeof rememberedSchema>[number];

export type Settings = Readonly<Record<string, string>>;

export interface Work {
    readonly command: readonly [string, ...string[]];
    readonly folder: string;
    readonly name: string;
    readonly settings: Settings;
}

export interface StartedProcess {
    readonly ended: Promise<void>;
    readonly log: string;
    readonly pid: number;
    readonly result: () => number | null;
}

export class CommandProblem extends Error {
    public constructor(
        public readonly work: string,
        public readonly log: string,
    ) {
        super(`${work} is niet gelukt.`);
    }
}

let failures = 0;
let remembered: Remembered[] = [];

function startTime(pid: number): string {
    return spawnSync('ps', ['-o', 'lstart=', '-p', String(pid)], {
        encoding: 'utf8',
        env: {
            LC_ALL: 'C',
            NODE_ENV: process.env.NODE_ENV,
            PATH: process.env.PATH,
            TZ: 'UTC',
        },
    }).stdout.trim();
}

function isStillRunning({ pid, startedAt }: Remembered): boolean {
    return startedAt !== '' && startTime(pid) === startedAt;
}

async function keepRemembered(): Promise<void> {
    await writeFile(FILE, JSON.stringify(remembered), { mode: 0o600 });
}

async function remember(pid: number): Promise<void> {
    remembered = [...remembered, { pid, startedAt: startTime(pid) }];
    await keepRemembered();
}

async function forget(pid: number): Promise<void> {
    remembered = remembered.filter((entry) => entry.pid !== pid);
    await keepRemembered();
}

function readRemembered(): readonly Remembered[] {
    return existsSync(FILE)
        ? rememberedSchema.parse(JSON.parse(readFileSync(FILE, 'utf8')))
        : [];
}

async function removeFailedLogs(): Promise<void> {
    const folder = keptFolder('logs');
    const names = await readdir(folder);
    await Promise.all(
        names
            .filter((name) => FAILED_LOG.test(name))
            .map((name) => rm(path.join(folder, name), { force: true })),
    );
}

function failedWork(name: string, log: string): CommandProblem {
    failures += 1;
    const kept = path.join(
        keptFolder('logs'),
        `${name}-mislukt-${failures}.log`,
    );
    renameSync(log, kept);
    return new CommandProblem(name, kept);
}

export async function takeOver(): Promise<boolean> {
    const [start, ...programs] = readRemembered();
    if (start !== undefined && isStillRunning(start)) {
        return false;
    }
    await Promise.all(
        programs.filter(isStillRunning).map(({ pid }) => endGroup(pid)),
    );
    await removeFailedLogs();
    remembered = [];
    await remember(process.pid);
    return true;
}

export async function handOver(): Promise<void> {
    await rm(FILE, { force: true });
}

function signalGroup(pid: number, signal: NodeJS.Signals | 0): boolean {
    try {
        return process.kill(-pid, signal);
    } catch {
        return false;
    }
}

export async function endGroup(pid: number): Promise<void> {
    const end = Date.now() + LONGEST_STOP;
    signalGroup(pid, 'SIGTERM');
    while (signalGroup(pid, 0) && Date.now() < end) {
        await wait(TIME_BETWEEN_LOOKS);
    }
    signalGroup(pid, 'SIGKILL');
}

export async function startProcess({
    command: [program, ...parameters],
    folder,
    name,
    settings,
}: Work): Promise<StartedProcess> {
    const log = path.join(keptFolder('logs'), `${name}.log`);
    const output = openSync(log, 'w', 0o600);
    let started: ChildProcess;
    try {
        started = spawn(program, parameters, {
            cwd: folder,
            detached: true,
            env: { ...process.env, ...settings },
            stdio: ['ignore', output, output],
        });
    } finally {
        closeSync(output);
    }
    const ended = new Promise<void>((resolve) => {
        started.once('exit', () => resolve());
        started.once('error', () => resolve());
    });
    if (started.pid === undefined) {
        await ended;
        throw failedWork(name, log);
    }
    await remember(started.pid);
    return {
        ended,
        log,
        pid: started.pid,
        result: () => started.exitCode,
    };
}

export async function stopProcess({ pid }: StartedProcess): Promise<void> {
    await endGroup(pid);
    await forget(pid);
}

export async function runToEnd(
    work: Work,
    stop?: AbortSignal,
): Promise<string> {
    stop?.throwIfAborted();
    const started = await startProcess(work);
    const interrupted = new Promise<void>((resolve) => {
        stop?.addEventListener('abort', () => resolve(), { once: true });
    });
    await Promise.race([started.ended, interrupted]);
    await stopProcess(started);
    stop?.throwIfAborted();
    if (started.result() !== 0) {
        throw failedWork(work.name, started.log);
    }
    return readFileSync(started.log, 'utf8');
}

export function tellLastLines(what: string, log: string): void {
    const lines = stripVTControlCharacters(readFileSync(log, 'utf8'))
        .split('\n')
        .filter((line) => !NOISE.test(line))
        .slice(-SHOWN_LINES)
        .map((line) => `    ${line.replaceAll(SHOP_FOLDER, '')}`)
        .join('\n');
    console.error(
        `\n${what} De laatste regels:\n${lines}\n  Meer staat in ${log.replace(SHOP_FOLDER, '')}\n`,
    );
}
