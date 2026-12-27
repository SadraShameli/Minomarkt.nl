import { randomUUID } from 'node:crypto';
import { parseEnv } from 'node:util';

import { z } from 'zod';

import { ShopMode } from '@minomarkt/shared/mode';
import { PUBLISHABLE_KEY_SETTING } from './publishable-key.ts';
import {
    DATABASES,
    describeApplications,
    HostSetting,
    HOURLY,
    imageOf,
    nameOf,
    type Place,
    Program,
    RELEASED_PROGRAMS,
    type ReleasedProgram,
    StepCommand,
} from './applications.ts';
import {
    type Dokploy,
    type DokployApplication,
    type DokployDatabase,
    ReleaseProblem,
} from './dokploy.ts';
import { findDifferences } from './find-differences.ts';
import type { Given } from './wanted-domains.ts';

const SAVE_MINUTES = 30;
const PAGES_MINUTES = 20;

const ASK_COMMANDS: Readonly<Record<ReleasedProgram, StepCommand>> = {
    render: StepCommand.AskRender,
    worker: StepCommand.AskWorker,
    medusa: StepCommand.AskMedusa,
    web: StepCommand.AskWeb,
};

const commitSchema = z.string().regex(/^[0-9a-f]{40}$/);

const goodSchema = z.object({
    before: commitSchema.nullable(),
    now: commitSchema,
});

const noteSchema = z.strictObject({
    live: goodSchema.optional(),
    test: goodSchema.optional(),
});

const settingsSchema = z.object({
    [HostSetting.Site]: z.url({ protocol: /^https$/ }),
    SHOP_MODE: z.enum([ShopMode.Live, ShopMode.Test]),
});

type Note = z.infer<typeof noteSchema>;

export type GoodCommits = z.infer<typeof goodSchema>;

interface KnownApplication {
    readonly appName: string;
    readonly found: DokployApplication;
    readonly id: string;
}

interface ShopParts {
    readonly address: string;
    readonly applications: ReadonlyMap<Program, KnownApplication>;
    readonly database: DokployDatabase;
    readonly dokploy: Dokploy;
    readonly environmentId: string;
    readonly given: Given;
    readonly mode: ShopMode;
    readonly note: Note;
    readonly place: Place;
}

export function isCommit(text: string | undefined): text is string {
    return commitSchema.safeParse(text).success;
}

export function messageOf(error: unknown): string {
    return error instanceof ReleaseProblem
        ? error.message
        : 'something unexpected went wrong';
}

export class RunningShop {
    readonly address: string;
    readonly mode: ShopMode;
    readonly #applications: ReadonlyMap<Program, KnownApplication>;
    readonly #database: DokployDatabase;
    readonly #dokploy: Dokploy;
    readonly #environmentId: string;
    readonly #given: Given;
    readonly #note: Note;
    readonly #place: Place;

    private constructor(parts: ShopParts) {
        this.address = parts.address;
        this.mode = parts.mode;
        this.#applications = parts.applications;
        this.#database = parts.database;
        this.#dokploy = parts.dokploy;
        this.#environmentId = parts.environmentId;
        this.#given = parts.given;
        this.#note = parts.note;
        this.#place = parts.place;
    }

    static async open(
        dokploy: Dokploy,
        environmentId: string,
        place: Place,
    ): Promise<RunningShop> {
        const environment = await dokploy.readEnvironment(environmentId);
        const given: Given = parseEnv(environment.env);
        const settings = settingsSchema.safeParse(given);
        if (!settings.success) {
            throw new ReleaseProblem(
                'SITE_ADDRESS or SHOP_MODE is missing or wrong in Dokploy',
            );
        }
        const applications = new Map<Program, KnownApplication>();
        let note: Note = {};
        const databaseId = environment.postgres.find(
            ({ name }) => name === nameOf(place, Program.Postgres),
        )?.postgresId;
        if (databaseId === undefined) {
            throw new ReleaseProblem('Dokploy has no database of the shop');
        }
        const database = await dokploy.readDatabase(databaseId);
        for (const program of Object.values(Program)) {
            if (program === Program.Postgres) {
                continue;
            }
            const id = environment.applications.find(
                ({ name }) => name === nameOf(place, program),
            )?.applicationId;
            if (id === undefined) {
                throw new ReleaseProblem(
                    `Dokploy has no application ${program}`,
                );
            }
            const found = await dokploy.readApplication(id);
            applications.set(program, { appName: found.appName, found, id });
            if (program === Program.Step) {
                note = readNote(found.description);
            }
        }
        return new RunningShop({
            address: settings.data[HostSetting.Site],
            applications,
            database,
            dokploy,
            environmentId,
            given,
            mode: settings.data.SHOP_MODE,
            note,
            place,
        });
    }

    get good(): GoodCommits | null {
        return this.mode === ShopMode.Live
            ? (this.#note.live ?? null)
            : (this.#note.test ?? null);
    }

    get wasLive(): boolean {
        return this.#note.live !== undefined;
    }

    runs(commit: string): boolean {
        return RELEASED_PROGRAMS.every(
            (program) =>
                this.#find(program).found.dockerImage ===
                imageOf(program, commit),
        );
    }

    async findDifferences(): Promise<readonly string[]> {
        const texts: string[] = [];
        for (const application of describeApplications(this.#place)) {
            const { program } = application;
            const { found, id } = this.#find(program);
            const names = findDifferences({
                application,
                found,
                given: this.#given,
                place: this.#place,
                schedules: await this.#dokploy.readSchedules(id),
            });
            if (names.length > 0) {
                texts.push(`${program} (${names.join(', ')})`);
            }
        }
        return texts;
    }

    async isDeploying(): Promise<boolean> {
        for (const program of [...RELEASED_PROGRAMS, Program.Step]) {
            if (await this.#dokploy.isDeploying(this.#find(program).id)) {
                return true;
            }
        }
        return false;
    }

    async save(): Promise<void> {
        for (const name of DATABASES) {
            const copy = this.#database.backups.find(
                ({ customName }) => customName === `${name}-${HOURLY}`,
            );
            if (copy === undefined) {
                throw new ReleaseProblem(
                    `Dokploy makes no hourly copy of ${name}`,
                );
            }
            await this.#dokploy.makeCopy(copy.backupId, SAVE_MINUTES);
        }
    }

    async deploy(program: Program, commit: string): Promise<void> {
        const { id } = this.#find(program);
        await this.#dokploy.change('application.update', {
            applicationId: id,
            dockerImage: imageOf(program, commit),
        });
        await this.#dokploy.deploy(id, `Release ${commit} ${randomUUID()}`);
    }

    async startStep(commit: string): Promise<void> {
        await this.deploy(Program.Step, commit);
        await this.#dokploy.waitUntilUp(this.#find(Program.Step).appName);
    }

    async changeTables(): Promise<void> {
        const run = await this.#run(
            Program.Step,
            StepCommand.ChangeTables,
            30,
        );
        const log = await this.#dokploy.readLog(run);
        const key = /^Publishable key: (pk_\w+)\s*$/m.exec(log)?.[1];
        if (key === undefined) {
            throw new ReleaseProblem('the step names no publishable key');
        }
        await this.#keepPublishableKey(key);
    }

    async ask(program: ReleasedProgram): Promise<void> {
        await this.#run(Program.Step, ASK_COMMANDS[program], 12);
    }

    async look(): Promise<void> {
        await this.#run(Program.Step, StepCommand.LookAtShop, 5);
    }

    async openPages(): Promise<readonly string[]> {
        const run = await this.#run(
            Program.Step,
            StepCommand.OpenPages,
            PAGES_MINUTES,
        );
        const log = await this.#dokploy.readLog(run);
        return [...log.matchAll(/^Page failed: (\/[\w\-/]*)$/gm)].flatMap(
            ([, path]) => path ?? [],
        );
    }

    async stop(program: Program): Promise<void> {
        const { appName, id } = this.#find(program);
        await this.#dokploy.stop(id);
        await this.#dokploy.waitUntilStopped(
            appName,
            this.#database.appName,
        );
    }

    async writeGood(good: GoodCommits): Promise<void> {
        const note = JSON.stringify({ ...this.#note, [this.mode]: good });
        const { id } = this.#find(Program.Step);
        const isWritten = async (): Promise<boolean> =>
            (await this.#dokploy.readApplication(id)).description === note;
        try {
            await this.#dokploy.change('application.update', {
                applicationId: id,
                description: note,
            });
        } catch (error) {
            if (!(await isWritten())) {
                throw error;
            }
        }
    }

    async #readSettings(): Promise<string> {
        const { env } = await this.#dokploy.readEnvironment(
            this.#environmentId,
        );
        return env;
    }

    async #keepPublishableKey(key: string): Promise<void> {
        const isKept = (env: string): boolean =>
            parseEnv(env)[PUBLISHABLE_KEY_SETTING] === key;
        const before = await this.#readSettings();
        if (isKept(before)) {
            return;
        }
        const others = before
            .split('\n')
            .filter((line) => !line.startsWith(`${PUBLISHABLE_KEY_SETTING}=`));
        await this.#dokploy.change('environment.update', {
            env: [...others, `${PUBLISHABLE_KEY_SETTING}=${key}`].join('\n'),
            environmentId: this.#environmentId,
        });
        if (!isKept(await this.#readSettings())) {
            throw new ReleaseProblem(
                'Dokploy did not keep the publishable key',
            );
        }
    }

    #find(program: Program): KnownApplication {
        const found = this.#applications.get(program);
        if (found === undefined) {
            throw new ReleaseProblem(`Dokploy has no application ${program}`);
        }
        return found;
    }

    async #run(
        program: Program,
        name: string,
        minutes: number,
    ): Promise<string> {
        const schedules = await this.#dokploy.readSchedules(
            this.#find(program).id,
        );
        const schedule = schedules.find((known) => known.name === name);
        if (schedule === undefined) {
            throw new ReleaseProblem(`Dokploy has no command "${name}"`);
        }
        return this.#dokploy.runSchedule(schedule.scheduleId, minutes);
    }
}

function readNote(text: string | null): Note {
    if (!text) {
        return {};
    }
    try {
        return noteSchema.parse(JSON.parse(text));
    } catch {
        throw new ReleaseProblem(
            'The note of the last good commit cannot be read',
        );
    }
}
