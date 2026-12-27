import { spawn } from 'node:child_process';
import {
    closeSync,
    existsSync,
    openSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { parseArgs, stripVTControlCharacters } from 'node:util';

import { $ } from 'bun';
import { z } from 'zod';

import { keptFolder } from '../local/kept.ts';
import { endGroup } from '../local/processes.ts';
import { prepareSettings, readKept } from '../local/settings.ts';
import { readRan, totalOf } from './counted.ts';
import { findMissing, SHOP_FOLDER } from './missing.ts';
import {
    countFileOf,
    describeSteps,
    RESULTS,
    Stage,
    type Step,
    TEST_SHOP_SETTINGS,
} from './parts.ts';
import {
    isInOneGo,
    type Result,
    resultSchema,
    writeReport,
} from './report.ts';

const LOCK = resolve(SHOP_FOLDER, '../.claude/final-round');
const RESULTS_FILE = join(SHOP_FOLDER, RESULTS, 'results.json');
const REPORT = `${RESULTS}/report.md`;
const TEST_SHOP_FILE = join(SHOP_FOLDER, TEST_SHOP_SETTINGS);
const SHOP_LOG = `${RESULTS}/shop.log`;
const SHOP_RUNS = 'De winkel draait.';
const SHOP_FAILS = "Niet alle programma's draaien.";
const LONGEST_SHOP_START = 30 * 60_000;
const TIME_BETWEEN_LOOKS = 1_000;
const SHOWN_LINES = 20;
const MINUTE = 60_000;
const USUAL_MINUTES = 30;

class RoundProblem extends Error {}

interface Started {
    readonly ended: Promise<number | null>;
    readonly pid: number | undefined;
}

function start(
    [program, ...parameters]: readonly [string, ...string[]],
    log: string,
    {
        folder = '.',
        inTestMode,
        settings,
    }: Pick<Step, 'folder' | 'inTestMode' | 'settings'> = {},
): Started {
    const output = openSync(join(SHOP_FOLDER, log), 'w', 0o600);
    const started = spawn(program, parameters, {
        cwd: join(SHOP_FOLDER, folder),
        detached: true,
        env: {
            ...process.env,
            ...readKept(),
            ...(inTestMode ? readKept(TEST_SHOP_FILE) : {}),
            FILES_ARE_MADE: 'yes',
            ...settings,
        },
        stdio: ['ignore', output, output],
    });
    closeSync(output);
    return {
        ended: new Promise((settle) => {
            started.once('exit', settle);
            started.once('error', () => settle(null));
        }),
        pid: started.pid,
    };
}

function findUnknownSettings({
    inTestMode,
    wantedSettings = [],
}: Step): readonly string[] {
    const known = inTestMode ? readKept(TEST_SHOP_FILE) : {};
    return wantedSettings.filter((name) => !known[name]);
}

function keepComputerAwake(): void {
    if (process.platform === 'darwin') {
        spawn('caffeinate', ['-i', '-w', String(process.pid)], {
            stdio: 'ignore',
        }).unref();
    }
}

function readLog(log: string): string {
    return stripVTControlCharacters(
        readFileSync(join(SHOP_FOLDER, log), 'utf8'),
    );
}

function lastLinesOf(log: string): string {
    return readLog(log)
        .split('\n')
        .filter((line) => line.trim() !== '')
        .slice(-SHOWN_LINES)
        .join('\n');
}

async function readCommit(): Promise<string> {
    const changed = await $`git status --porcelain -- .`
        .cwd(SHOP_FOLDER)
        .text();
    if (changed.trim() !== '') {
        throw new RoundProblem(
            'Er staan wijzigingen in shop/ die nog niet zijn vastgelegd. Leg ze eerst vast, anders hoort de uitslag bij geen enkele versie.',
        );
    }
    const commit = await $`git rev-parse HEAD`.cwd(SHOP_FOLDER).text();
    return commit.trim();
}

function readResults(): readonly Result[] {
    return existsSync(RESULTS_FILE)
        ? z
              .array(resultSchema)
              .parse(JSON.parse(readFileSync(RESULTS_FILE, 'utf8')))
        : [];
}

class FinalRound {
    private readonly round = new Date().toISOString();
    private readonly steps = describeSteps();
    private results = readResults();

    public constructor(
        private readonly commit: string,
        private readonly stop: AbortSignal,
    ) {}

    public note(id: string, note: string): void {
        const step = this.steps.find((candidate) => candidate.id === id);
        if (step?.byHand === undefined) {
            const known = this.steps
                .filter(({ byHand }) => byHand !== undefined)
                .map((candidate) => candidate.id);
            throw new RoundProblem(
                `"${id}" kun je niet met de hand afvinken. Dit kan wel: ${known.join(', ')}.`,
            );
        }
        if (note.trim() === '') {
            throw new RoundProblem(
                `Schrijf erbij wat je zag: bun run final-round --done ${id} "wat je zag"`,
            );
        }
        this.keep({ id, isGood: true, lastLines: '', note });
    }

    public async run(onlyFailed: boolean): Promise<void> {
        await prepareSettings();
        const wanted = this.steps.filter((step) =>
            this.isChosen(step, onlyFailed),
        );
        const chosen = this.steps.filter(
            (step) =>
                wanted.includes(step) ||
                ((step.isGate || step.isAlwaysRun) &&
                    step.command !== undefined &&
                    wanted.some(({ stage }) => stage === step.stage)),
        );
        const again = new Set(chosen.map(({ id }) => id));
        this.results = this.results.filter(
            ({ commit, id, note }) =>
                !again.has(id) &&
                (onlyFailed || (note !== undefined && commit === this.commit)),
        );
        this.save();
        const inStage = (stage: Stage) =>
            chosen.filter(
                (step) =>
                    step.stage === stage &&
                    (!step.inTestMode || existsSync(TEST_SHOP_FILE)),
            );

        await this.runInOrder(inStage(Stage.Prepare));
        await this.runTogether(inStage(Stage.Together));
        await this.runWithShop(inStage(Stage.Shop));
        await this.runInOrder(inStage(Stage.TestShop));
    }

    public report(): boolean {
        const round = {
            commit: this.commit,
            missing: findMissing(),
            results: this.results,
            steps: this.steps,
        };
        const report = writeReport(round);
        writeFileSync(join(SHOP_FOLDER, REPORT), report, { mode: 0o600 });
        console.log(`\n${report}\nDit verslag staat in shop/${REPORT}.`);
        return isInOneGo(round);
    }

    private isChosen(step: Step, onlyFailed: boolean): boolean {
        if (step.command === undefined) {
            return false;
        }
        if (step.stage === Stage.Prepare) {
            return true;
        }
        const result = this.results.find(({ id }) => id === step.id);
        return onlyFailed
            ? result?.isGood !== true
            : result?.note === undefined || result.commit !== this.commit;
    }

    private async runInOrder(steps: readonly Step[]): Promise<boolean> {
        let isGood = true;
        for (const step of steps) {
            const isStepGood = await this.runStep(step);
            isGood &&= isStepGood;
            if (step.isGate && !isStepGood) {
                break;
            }
        }
        return isGood;
    }

    private async runTogether(steps: readonly Step[]): Promise<void> {
        const lanes = Map.groupBy(steps, ({ id, lane }) => lane ?? id);
        const ends = await Promise.allSettled(
            [...lanes.values()].map((lane) => this.runInOrder(lane)),
        );
        for (const end of ends) {
            if (end.status === 'rejected') {
                throw end.reason;
            }
        }
    }

    private async runWithShop(steps: readonly Step[]): Promise<void> {
        if (steps.length === 0) {
            return;
        }
        console.log('De winkel starten...');
        const shop = start(
            ['bun', 'infra/local/start.ts', '--image', this.commit],
            SHOP_LOG,
        );
        try {
            if (await this.isShopUp(shop)) {
                await this.runInOrder(steps);
                return;
            }
            for (const { id } of steps) {
                this.keep({
                    id,
                    isGood: false,
                    lastLines: `De winkel startte niet.\n${lastLinesOf(SHOP_LOG)}`,
                    log: SHOP_LOG,
                });
            }
        } finally {
            console.log('De winkel stoppen...');
            if (shop.pid !== undefined) {
                try {
                    process.kill(shop.pid, 'SIGTERM');
                } catch {
                    console.log('De winkel was al gestopt.');
                }
            }
            await shop.ended;
        }
    }

    private async isShopUp({ ended }: Started): Promise<boolean> {
        let hasEnded = false;
        void ended.then(() => {
            hasEnded = true;
        });
        const end = Date.now() + LONGEST_SHOP_START;
        while (!hasEnded && Date.now() < end) {
            const log = readLog(SHOP_LOG);
            if (log.includes(SHOP_RUNS)) {
                return true;
            }
            if (log.includes(SHOP_FAILS)) {
                return false;
            }
            await wait(TIME_BETWEEN_LOOKS, undefined, { signal: this.stop });
        }
        return false;
    }

    private async runStep(step: Step): Promise<boolean> {
        const {
            command,
            counter,
            id,
            longestMinutes = USUAL_MINUTES,
            name,
            needs,
            part,
        } = step;
        this.stop.throwIfAborted();
        if (command === undefined) {
            throw new RoundProblem(`"${id}" heeft geen opdracht.`);
        }
        const absent = needs?.filter(
            (file) => !existsSync(join(SHOP_FOLDER, file)),
        );
        if (needs?.length === 0 || (absent && absent.length > 0)) {
            const files = absent?.join('\n') ?? '';
            return this.keep({
                id,
                isGood: false,
                lastLines: `Deze tests bestaan niet:\n${files || 'geen enkele gevonden'}`,
            });
        }
        const unknown = findUnknownSettings(step);
        if (unknown.length > 0) {
            return this.keep({
                id,
                isGood: false,
                lastLines: `In shop/${TEST_SHOP_SETTINGS} ontbreekt: ${unknown.join(', ')}`,
            });
        }
        console.log(`  ${part}. ${name}...`);
        const log = `${RESULTS}/${id.replaceAll(':', '-')}.log`;
        const countFile = join(SHOP_FOLDER, countFileOf(id));
        rmSync(countFile, { force: true });
        const startedAt = Date.now();
        const { code, isTooLate } = await this.waitFor(
            start(command, log, step),
            longestMinutes * MINUTE,
        );
        const ran = counter ? readRan(counter, countFile) : undefined;
        const faults = [
            ...(isTooLate
                ? [`Na ${longestMinutes} minuten afgebroken: dit duurt te lang.`]
                : []),
            ...(ran && totalOf(ran) === 0
                ? ['Er draaide geen enkele test. Dit bewijst niets.']
                : []),
        ];
        const isGood = code === 0 && faults.length === 0;
        const minutes = Math.ceil((Date.now() - startedAt) / MINUTE);
        console.log(
            `  ${part}. ${name}: ${isGood ? 'goed' : 'fout'}, ${minutes} min`,
        );
        return this.keep({
            id,
            isGood,
            lastLines: isGood
                ? ''
                : [lastLinesOf(log), ...faults].join('\n').trim(),
            log,
            minutes,
            ran,
        });
    }

    private async waitFor(
        { ended, pid }: Started,
        longest: number,
    ): Promise<{ readonly code: number | null; readonly isTooLate: boolean }> {
        const halted = Promise.withResolvers<null>();
        const onStop = () => halted.resolve(null);
        this.stop.addEventListener('abort', onStop, { once: true });
        let isTooLate = false;
        const timer = setTimeout(() => {
            isTooLate = true;
            halted.resolve(null);
        }, longest);
        const code = await Promise.race([ended, halted.promise]);
        clearTimeout(timer);
        this.stop.removeEventListener('abort', onStop);
        if ((isTooLate || this.stop.aborted) && pid !== undefined) {
            await endGroup(pid);
        }
        this.stop.throwIfAborted();
        return { code, isTooLate };
    }

    private keep(result: Omit<Result, 'commit' | 'round'>): boolean {
        this.results = [
            ...this.results.filter(({ id }) => id !== result.id),
            { ...result, commit: this.commit, round: this.round },
        ];
        this.save();
        return result.isGood;
    }

    private save(): void {
        writeFileSync(RESULTS_FILE, JSON.stringify(this.results, null, 4), {
            mode: 0o600,
        });
    }
}

async function main(): Promise<void> {
    if (!existsSync(LOCK)) {
        throw new RoundProblem(
            'De eindronde is nog dicht. Alleen de leider opent hem, als alles gebouwd is en de eigenaar ja zegt.',
        );
    }
    const { positionals, values } = parseArgs({
        allowPositionals: true,
        options: {
            done: { type: 'string' },
            failed: { default: false, type: 'boolean' },
        },
    });
    const stopping = new AbortController();
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
        process.on(signal, () => stopping.abort());
    }
    keptFolder('final-round');
    keepComputerAwake();
    const round = new FinalRound(await readCommit(), stopping.signal);
    if (values.done !== undefined) {
        round.note(values.done, positionals.join(' '));
    } else {
        try {
            await round.run(values.failed);
        } catch (error) {
            if (!stopping.signal.aborted) {
                throw error;
            }
            console.log('\nGestopt. Wat klaar was, is bewaard.');
        }
    }
    if (!round.report()) {
        process.exitCode = 1;
    }
}

try {
    await main();
} catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
}
