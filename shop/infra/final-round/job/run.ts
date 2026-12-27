import { spawn } from 'node:child_process';
import {
    closeSync,
    existsSync,
    openSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as wait } from 'node:timers/promises';
import { stripVTControlCharacters } from 'node:util';

import { keptFolder } from '@minomarkt/infra/local/kept';
import { endGroup } from '@minomarkt/infra/local/processes';
import { prepareSettings, readKept } from '@minomarkt/infra/local/settings';
import { $ } from 'bun';

import { COMMIT_SETTING } from '../commit.ts';
import { readRan, totalOf } from '../counted.ts';
import { checkRoundIsOpen, RoundProblem } from '../lock.ts';
import {
    askFreeShare,
    askProcesses,
    bytesOf,
    GIBIBYTE,
    LEAST_FREE,
    limitsFor,
    treeOf,
} from '../memory.ts';
import { SHOP_FOLDER } from '../missing.ts';
import { JobEnd, MACHINE_SETTING, RESULTS_NAME, RoundOrder } from '../order.ts';
import {
    countFileOf,
    describeJobs,
    folderOf,
    type Job,
    Phase,
    RELEASE_SETTINGS,
    type Step,
    TESTS_PROJECT,
} from '../parts.ts';
import type { Result } from '../report.ts';

const SHOP_RUNS = 'De winkel draait.';
const SHOP_FAILS = "Niet alle programma's draaien.";
const LONGEST_SHOP_START = 30 * 60_000;
const TIME_BETWEEN_LOOKS = 1000;
const TIME_BETWEEN_COUNTS = 3000;
const SHOWN_LINES = 20;
const MINUTE = 60_000;
const USUAL_MINUTES = 30;

class MemoryProblem extends Error {
    public constructor(
        message: string,
        public readonly end: number,
    ) {
        super(message);
    }
}

class Interrupted extends Error {}

interface Started {
    readonly ended: Promise<number | null>;
    readonly pid: number | undefined;
}

function readLog(log: string): string {
    return stripVTControlCharacters(
        readFileSync(path.join(SHOP_FOLDER, log), 'utf8'),
    );
}

function lastLinesOf(log: string): string {
    return readLog(log)
        .split('\n')
        .filter((line) => line.trim() !== '')
        .slice(-SHOWN_LINES)
        .join('\n');
}

async function endTree(root: number): Promise<void> {
    const tree = treeOf(root, await askProcesses());
    await endGroup(root);
    const running = new Set((await askProcesses()).map(({ pid }) => pid));
    for (const { pid } of tree.filter((row) => running.has(row.pid))) {
        try {
            process.kill(pid, 'SIGKILL');
        } catch {
            console.log(`  Programma ${pid} was al gestopt.`);
        }
    }
}

class JobRun {
    private readonly folder: string;
    private readonly processesGb: number;
    private readonly results: Result[] = [];

    public constructor(
        private readonly job: Job,
        private readonly order: RoundOrder,
        private readonly halt: AbortController,
    ) {
        this.folder = folderOf(job.id);
        this.processesGb = job.memoryGb - (job.containersGb ?? 0);
        rmSync(path.join(SHOP_FOLDER, this.folder), {
            force: true,
            recursive: true,
        });
        keptFolder(path.join('final-round', job.id));
        this.save();
    }

    public async run(): Promise<void> {
        const steps = this.job.steps.filter(({ id }) =>
            this.order.steps.includes(id),
        );
        const done = new AbortController();
        const watch = this.watchMemory(done.signal);
        try {
            if (this.job.phase === Phase.Prepare) {
                await prepareSettings();
            }
            await (this.job.isWithShop
                ? this.runWithShop(steps)
                : this.runInOrder(steps));
        } finally {
            done.abort();
            await watch;
        }
    }

    private async watchMemory(done: AbortSignal): Promise<void> {
        try {
            while (!done.aborted && !this.halt.signal.aborted) {
                await this.checkMemory();
                await wait(TIME_BETWEEN_COUNTS, undefined, {
                    signal: done,
                }).catch(() => undefined);
            }
        } catch (error) {
            this.halt.abort(error);
        }
    }

    private async checkMemory(): Promise<void> {
        const [processes, freeShare] = await Promise.all([
            askProcesses(),
            askFreeShare(),
        ]);
        if (freeShare < LEAST_FREE) {
            throw new MemoryProblem(
                'Minder dan een kwart van het geheugen is vrij. De ronde stopt op deze computer.',
                JobEnd.MemoryIsFull,
            );
        }
        const used = bytesOf(treeOf(process.pid, processes));
        if (used > this.processesGb * GIBIBYTE) {
            throw new MemoryProblem(
                `Afgebroken: de programma's gebruikten meer dan ${this.processesGb} GB geheugen.`,
                JobEnd.Broken,
            );
        }
    }

    private async runInOrder(steps: readonly Step[]): Promise<void> {
        for (const step of steps) {
            const isGood = await this.runStep(step);
            if (step.isGate && !isGood) {
                break;
            }
        }
    }

    private async runWithShop(steps: readonly Step[]): Promise<void> {
        const log = `${this.folder}/shop.log`;
        console.log(`  ${this.job.id}: de winkel starten...`);
        const shop = this.start(
            ['bun', 'infra/local/start.ts', '--image', this.order.commit],
            log,
        );
        try {
            if (await this.isShopUp(shop, log)) {
                await this.runInOrder(steps);
                return;
            }
            for (const { id } of steps) {
                this.keep({
                    id,
                    isGood: false,
                    lastLines: `De winkel startte niet.\n${lastLinesOf(log)}`,
                    log,
                });
            }
        } catch (error) {
            const [first] = steps;
            if (
                error instanceof MemoryProblem &&
                first !== undefined &&
                this.results.length === 0
            ) {
                this.keep({
                    id: first.id,
                    isGood: false,
                    lastLines: `De winkel startte niet. ${error.message}`,
                    log,
                });
            }
            throw error;
        } finally {
            console.log(`  ${this.job.id}: de winkel stoppen...`);
            if (shop.pid !== undefined) {
                try {
                    process.kill(shop.pid, 'SIGTERM');
                } catch {
                    console.log('  De winkel was al gestopt.');
                }
            }
            await shop.ended;
        }
    }

    private async isShopUp(
        { ended }: Started,
        shopLog: string,
    ): Promise<boolean> {
        const shop = { hasEnded: false };
        void ended.then(() => {
            shop.hasEnded = true;
        });
        const end = Date.now() + LONGEST_SHOP_START;
        while (!shop.hasEnded && Date.now() < end) {
            this.halt.signal.throwIfAborted();
            const log = readLog(shopLog);
            if (log.includes(SHOP_RUNS)) {
                return true;
            }
            if (log.includes(SHOP_FAILS)) {
                return false;
            }
            await wait(TIME_BETWEEN_LOOKS);
        }
        return false;
    }

    private start(
        [program, ...parameters]: readonly [string, ...string[]],
        log: string,
        { folder = '.', settings }: Pick<Step, 'folder' | 'settings'> = {},
    ): Started {
        const output = openSync(path.join(SHOP_FOLDER, log), 'w', 0o600);
        const started = spawn(program, parameters, {
            cwd: path.join(SHOP_FOLDER, folder),
            detached: true,
            env: {
                ...process.env,
                ...readKept(),
                ...this.order.settings,
                ...limitsFor(this.processesGb),
                [COMMIT_SETTING]: this.order.commit,
                [MACHINE_SETTING]: this.order.machine,
                FILES_ARE_MADE: 'yes',
                ...settings,
            },
            stdio: ['ignore', output, output],
        });
        closeSync(output);
        return {
            ended: new Promise((resolve) => {
                started.once('exit', resolve);
                started.once('error', () => resolve(null));
            }),
            pid: started.pid,
        };
    }

    private findHindrance({ needs, wantedSettings = [] }: Step): string | null {
        if (needs !== undefined) {
            const absent = needs.filter(
                (file) => !existsSync(path.join(SHOP_FOLDER, file)),
            );
            if (needs.length === 0 || absent.length > 0) {
                return `Deze tests bestaan niet:\n${absent.join('\n') || 'geen enkele gevonden'}`;
            }
        }
        const unknown = wantedSettings.filter(
            (name) => !this.order.settings[name],
        );
        return unknown.length > 0
            ? `In shop/${RELEASE_SETTINGS} ontbreekt: ${unknown.join(', ')}`
            : null;
    }

    private async runStep(step: Step): Promise<boolean> {
        const {
            command,
            counter,
            id,
            longestMinutes = USUAL_MINUTES,
            name,
        } = step;
        this.halt.signal.throwIfAborted();
        if (command === undefined) {
            throw new RoundProblem(`"${id}" heeft geen opdracht.`);
        }
        const hindrance = this.findHindrance(step);
        if (hindrance !== null) {
            return this.keep({ id, isGood: false, lastLines: hindrance });
        }
        const log = `${this.folder}/${id}.log`;
        const startedAt = Date.now();
        console.log(`  ${name}...`);
        await this.removeTestDatabases(step);
        const { code, fault } = await this.waitFor(
            this.start(command, log, step),
            longestMinutes,
        ).finally(() => this.removeTestDatabases(step));
        const ran = counter
            ? readRan(
                  counter,
                  path.join(SHOP_FOLDER, countFileOf(this.job.id, id)),
              )
            : undefined;
        const faults = [
            ...(fault === null ? [] : [fault]),
            ...(ran && totalOf(ran) === 0
                ? ['Er draaide geen enkele test. Dit bewijst niets.']
                : []),
        ];
        const isGood = code === 0 && faults.length === 0;
        const minutes = Math.ceil((Date.now() - startedAt) / MINUTE);
        console.log(`  ${name}: ${isGood ? 'goed' : 'fout'}, ${minutes} min`);
        this.keep({
            id,
            isGood,
            lastLines: isGood
                ? ''
                : [lastLinesOf(log), ...faults].join('\n').trim(),
            log,
            minutes,
            ...(ran === undefined ? {} : { ran }),
        });
        this.halt.signal.throwIfAborted();
        return isGood;
    }

    private async waitFor(
        { ended, pid }: Started,
        longestMinutes: number,
    ): Promise<{
        readonly code: number | null;
        readonly fault: string | null;
    }> {
        const { signal } = this.halt;
        const halted = Promise.withResolvers<null>();
        const onHalt = () => halted.resolve(null);
        signal.addEventListener('abort', onHalt, { once: true });
        if (signal.aborted) {
            onHalt();
        }
        const time = { isUp: false };
        const timer = setTimeout(() => {
            time.isUp = true;
            halted.resolve(null);
        }, longestMinutes * MINUTE);
        const code = await Promise.race([ended, halted.promise]);
        clearTimeout(timer);
        signal.removeEventListener('abort', onHalt);
        if ((time.isUp || signal.aborted) && pid !== undefined) {
            await endTree(pid);
        }
        if (signal.aborted && !(signal.reason instanceof MemoryProblem)) {
            throw signal.reason;
        }
        if (signal.reason instanceof MemoryProblem) {
            return { code, fault: signal.reason.message };
        }
        return {
            code,
            fault: time.isUp
                ? `Na ${longestMinutes} minuten afgebroken: dit duurt te lang.`
                : null,
        };
    }

    private async removeTestDatabases({ settings }: Step): Promise<void> {
        const project = settings?.[TESTS_PROJECT];
        if (project !== undefined) {
            await $`docker compose --project-name ${project} down --volumes --remove-orphans`
                .nothrow()
                .quiet();
        }
    }

    private keep(
        result: Omit<Result, 'commit' | 'machine' | 'round'>,
    ): boolean {
        const { commit, machine, round } = this.order;
        this.results.push({ ...result, commit, machine, round });
        this.save();
        return result.isGood;
    }

    private save(): void {
        writeFileSync(
            path.join(SHOP_FOLDER, this.folder, RESULTS_NAME),
            JSON.stringify(this.results, null, 4),
            { mode: 0o600 },
        );
    }
}

async function readOrder(halt: AbortController): Promise<RoundOrder> {
    const lines = createInterface({ input: process.stdin });
    const first = Promise.withResolvers<string>();
    lines.once('line', first.resolve);
    lines.once('close', () => {
        const interrupted = new Interrupted('Gestopt.');
        first.reject(interrupted);
        halt.abort(interrupted);
    });
    return RoundOrder.parse(JSON.parse(await first.promise));
}

async function main(): Promise<number> {
    checkRoundIsOpen();
    const halt = new AbortController();
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
        process.on(signal, () => halt.abort(new Interrupted('Gestopt.')));
    }
    const order = await readOrder(halt);
    const job = describeJobs().find(({ id }) => id === order.job);
    if (job === undefined) {
        throw new RoundProblem(`"${order.job}" bestaat niet.`);
    }
    try {
        await new JobRun(job, order, halt).run();
        return JobEnd.Done;
    } catch (error) {
        if (error instanceof MemoryProblem) {
            console.error(error.message);
            return error.end;
        }
        throw error;
    }
}

if (import.meta.main) {
    try {
        process.exit(await main());
    } catch (error) {
        console.error(error instanceof Error ? error.message : error);
        process.exit(JobEnd.Broken);
    }
}
