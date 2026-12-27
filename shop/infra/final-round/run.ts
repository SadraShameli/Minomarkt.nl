import { type ChildProcess, spawn } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { parseArgs } from 'node:util';

import { z } from 'zod';

import { keptFolder } from '../local/kept.ts';
import { readKept } from '../local/settings.ts';
import { readCleanCommit } from './commit.ts';
import { checkRoundIsOpen, RoundProblem } from './lock.ts';
import { Machine, readMachines } from './machines.ts';
import { askRoom } from './memory.ts';
import { findMissing, SHOP_FOLDER } from './missing.ts';
import { JobEnd, RESULTS_NAME, type RoundOrder } from './order.ts';
import {
    describeJobs,
    describeSteps,
    folderOf,
    type Job,
    MOST_GB,
    Phase,
    PHASES,
    RELEASE_SETTINGS,
    RESULTS,
    type Step,
} from './parts.ts';
import {
    LOST_CONNECTION,
    logOnMac,
    PC_RESULTS,
    RoundPc,
} from './pc.ts';
import {
    chooseNext,
    machinesFor,
    type Place,
    waitsForRoom,
    whyNowhere,
} from './plan.ts';
import {
    isInOneGo,
    joinResults,
    type Result,
    resultSchema,
    writeReport,
} from './report.ts';

const RESULTS_FILE = join(SHOP_FOLDER, RESULTS, RESULTS_NAME);
const REPORT = `${RESULTS}/report.md`;
const LONGEST_WAIT_FOR_ROOM = 5 * 60_000;
const TIME_BETWEEN_LOOKS = 10_000;
const RUN_JOB = ['bun', 'infra/final-round/job/run.ts'] as const;

interface OpenPlace {
    hasImages: boolean;
    readonly machine: Machine;
    roomGb: number;
    readonly running: Set<Job>;
}

function keepComputerAwake(): void {
    if (process.platform === 'darwin') {
        spawn('caffeinate', ['-i', '-w', String(process.pid)], {
            stdio: 'ignore',
        }).unref();
    }
}

function readResults(file: string): readonly Result[] {
    return existsSync(file)
        ? z
              .array(resultSchema)
              .parse(JSON.parse(readFileSync(file, 'utf8')))
        : [];
}

function pickSettings(steps: readonly Step[]): RoundOrder['settings'] {
    const known = readKept(join(SHOP_FOLDER, RELEASE_SETTINGS));
    return Object.fromEntries(
        steps
            .flatMap(({ wantedSettings = [] }) => wantedSettings)
            .flatMap((name) => {
                const value = known[name];
                return value === undefined ? [] : [[name, value] as const];
            }),
    );
}

class FinalRound {
    private readonly jobs = describeJobs();
    private places: OpenPlace[] = [];
    private pc: RoundPc | undefined;
    private results = readResults(RESULTS_FILE);
    private readonly round = new Date().toISOString();
    private readonly steps = describeSteps();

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
        this.keep([
            {
                commit: this.commit,
                id,
                isGood: true,
                lastLines: '',
                note,
                round: this.round,
            },
        ]);
    }

    public async run(onlyFailed: boolean): Promise<void> {
        const chosen = this.chooseJobs(onlyFailed);
        await this.openPlaces();
        const again = new Set(
            chosen.flatMap(({ steps }) => steps.map(({ id }) => id)),
        );
        this.results = this.results.filter(
            ({ commit, id, note }) =>
                !again.has(id) &&
                (onlyFailed || (note !== undefined && commit === this.commit)),
        );
        this.save();
        for (const phase of PHASES) {
            await this.runPhase(chosen.filter((job) => job.phase === phase));
        }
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

    private chooseJobs(onlyFailed: boolean): readonly Job[] {
        const isWanted = (step: Step): boolean => {
            const result = this.results.find(({ id }) => id === step.id);
            return onlyFailed
                ? result?.isGood !== true
                : result?.note === undefined || result.commit !== this.commit;
        };
        const wanted = this.jobs.flatMap((job) =>
            job.steps.some(isWanted)
                ? [
                      {
                          ...job,
                          steps: job.steps.filter(
                              (step) => step.isAlwaysRun || isWanted(step),
                          ),
                      },
                  ]
                : [],
        );
        const wantsShop = wanted.some(({ isWithShop }) => isWithShop);
        return this.jobs.flatMap((job) => {
            const isNeeded =
                job.phase === Phase.Prepare ||
                (job.phase === Phase.Images && wantsShop);
            const own = isNeeded
                ? job
                : wanted.find(({ id }) => id === job.id);
            return own === undefined ? [] : [own];
        });
    }

    private async openPlaces(): Promise<void> {
        const { names, pcAddress, pcFolder } = readMachines({
            ...readKept(),
            ...process.env,
        });
        const places = names.map((machine) => ({
            hasImages: false,
            machine,
            roomGb: 0,
            running: new Set<Job>(),
        }));
        const pcPlace = places.find(({ machine }) => machine === Machine.Pc);
        if (pcPlace !== undefined) {
            console.log('De code naar de pc sturen...');
            this.pc = new RoundPc(pcAddress, pcFolder);
            pcPlace.roomGb = await this.pc.receive(this.commit);
            this.stop.throwIfAborted();
        }
        this.places = places;
    }

    private async runPhase(jobs: readonly Job[]): Promise<void> {
        await this.waitForAll(
            jobs
                .filter(({ isEverywhere }) => isEverywhere)
                .map((job) => this.runEverywhere(job)),
        );
        const waiting = jobs.filter(({ isEverywhere }) => !isEverywhere);
        const running = new Set<Promise<void>>();
        let idleSince = Date.now();
        try {
            while (waiting.length > 0 || running.size > 0) {
                this.stop.throwIfAborted();
                const places = await this.lookAtPlaces();
                const next = chooseNext(waiting, places);
                if (next !== null) {
                    waiting.splice(waiting.indexOf(next.job), 1);
                    const work = this.runAnywhere(
                        next.job,
                        next.machine,
                        waiting,
                    );
                    running.add(work);
                    void work
                        .catch(() => undefined)
                        .then(() => running.delete(work));
                } else if (running.size > 0) {
                    await Promise.race(running);
                    idleSince = Date.now();
                } else if (
                    waitsForRoom(waiting, places) &&
                    Date.now() - idleSince < LONGEST_WAIT_FOR_ROOM
                ) {
                    await wait(TIME_BETWEEN_LOOKS, undefined, {
                        signal: this.stop,
                    });
                } else {
                    for (const job of waiting.splice(0)) {
                        this.fail(job, whyNowhere(job, places));
                    }
                }
            }
        } finally {
            await Promise.allSettled(running);
        }
    }

    private async waitForAll(works: readonly Promise<void>[]): Promise<void> {
        for (const end of await Promise.allSettled(works)) {
            if (end.status === 'rejected') {
                throw end.reason;
            }
        }
    }

    private async lookAtPlaces(): Promise<readonly Place[]> {
        const mac = this.places.find(({ machine }) => machine === Machine.Mac);
        if (mac !== undefined && mac.running.size === 0) {
            mac.roomGb = Math.min(MOST_GB, await askRoom());
        }
        return this.places.map((place) => ({
            ...place,
            running: [...place.running],
        }));
    }

    private async runEverywhere(job: Job): Promise<void> {
        const places = this.places.filter(({ machine }) =>
            job.machines.includes(machine),
        );
        if (places.length === 0) {
            this.fail(job, 'Er doet geen computer meer mee.');
            return;
        }
        const found = await Promise.all(
            places.map(async (place) => {
                const results = await this.runOn(job, place);
                if (job.phase === Phase.Images) {
                    place.hasImages =
                        results?.every(({ isGood }) => isGood) ?? false;
                }
                return (
                    results ??
                    this.failures(job, 'De verbinding met de pc is weg.').map(
                        (result) => ({ ...result, machine: place.machine }),
                    )
                );
            }),
        );
        this.keep(joinResults(found.flat()));
    }

    private async runAnywhere(
        job: Job,
        machine: Machine,
        waiting: Job[],
    ): Promise<void> {
        const place = this.places.find((one) => one.machine === machine);
        if (place === undefined) {
            throw new RoundProblem(`${machine} doet niet mee.`);
        }
        const results = await this.runOn(job, place);
        if (results !== null) {
            this.keep(results);
        } else if (machinesFor(job, this.places).length > 0) {
            waiting.push(job);
        } else {
            this.fail(job, 'De verbinding met de pc is weg.');
        }
    }

    private async runOn(
        job: Job,
        place: OpenPlace,
    ): Promise<readonly Result[] | null> {
        const { machine } = place;
        const isOnPc = machine === Machine.Pc;
        const folder = isOnPc ? `${PC_RESULTS}/${job.id}` : folderOf(job.id);
        const file = join(SHOP_FOLDER, folder, RESULTS_NAME);
        rmSync(file, { force: true });
        console.log(`${job.id}: begint op de ${machine}`);
        place.running.add(job);
        try {
            const code = await this.startJob(job, machine);
            if (isOnPc) {
                await this.pc?.fetchResults(job.id);
            }
            const isLost =
                isOnPc && (code === LOST_CONNECTION || !existsSync(file));
            if (isLost || code === JobEnd.MemoryIsFull) {
                this.close(place, isLost);
            }
            this.stop.throwIfAborted();
            return isLost ? null : this.collect(job, machine, file);
        } finally {
            place.running.delete(job);
        }
    }

    private close({ machine }: OpenPlace, isLost: boolean): void {
        this.places = this.places.filter((place) => place.machine !== machine);
        console.log(
            isLost
                ? 'De pc antwoordt niet meer. De ronde gaat verder zonder de pc.'
                : `Er is te weinig geheugen vrij. De ronde stopt op de ${machine}.`,
        );
    }

    private collect(
        job: Job,
        machine: Machine,
        file: string,
    ): readonly Result[] {
        const found = readResults(file).map((result) => ({
            ...result,
            ...(result.log !== undefined && machine === Machine.Pc
                ? { log: logOnMac(job.id, result.log) }
                : {}),
        }));
        const missing = this.failures(
            job,
            'Niet gedraaid: een eerdere stap ging fout of de taak stopte.',
        )
            .filter(({ id }) => !found.some((result) => result.id === id))
            .map((result) => ({ ...result, machine }));
        return [...found, ...missing];
    }

    private async startJob(job: Job, machine: Machine): Promise<number | null> {
        const order: RoundOrder = {
            commit: this.commit,
            job: job.id,
            machine,
            round: this.round,
            settings: pickSettings(job.steps),
            steps: job.steps.map(({ id }) => id),
        };
        const [program, ...parameters] =
            machine === Machine.Pc && this.pc ? this.pc.runJob() : RUN_JOB;
        const started = spawn(program, parameters, {
            cwd: SHOP_FOLDER,
            detached: true,
            stdio: ['pipe', 'inherit', 'inherit'],
        });
        return this.waitFor(started, `${JSON.stringify(order)}\n`);
    }

    private async waitFor(
        started: ChildProcess,
        order: string,
    ): Promise<number | null> {
        const ended = new Promise<number | null>((settle) => {
            started.once('exit', settle);
            started.once('error', () => settle(null));
        });
        const { stdin } = started;
        stdin?.on('error', () => {
            console.log('De taak luistert niet meer.');
        });
        stdin?.write(order);
        const onStop = () => stdin?.end();
        this.stop.addEventListener('abort', onStop, { once: true });
        if (this.stop.aborted) {
            onStop();
        }
        const code = await ended;
        this.stop.removeEventListener('abort', onStop);
        return code;
    }

    private failures(job: Job, lastLines: string): readonly Result[] {
        return job.steps.map(({ id }) => ({
            commit: this.commit,
            id,
            isGood: false,
            lastLines,
            round: this.round,
        }));
    }

    private fail(job: Job, why: string): void {
        this.keep(this.failures(job, why));
    }

    private keep(results: readonly Result[]): void {
        const ids = new Set(results.map(({ id }) => id));
        this.results = [
            ...this.results.filter(({ id }) => !ids.has(id)),
            ...results,
        ];
        this.save();
    }

    private save(): void {
        writeFileSync(RESULTS_FILE, JSON.stringify(this.results, null, 4), {
            mode: 0o600,
        });
    }
}

async function main(): Promise<void> {
    checkRoundIsOpen();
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
    const round = new FinalRound(await readCleanCommit(), stopping.signal);
    if (values.done !== undefined) {
        round.note(values.done, positionals.join(' '));
    } else {
        keepComputerAwake();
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
