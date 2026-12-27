import { setTimeout as sleep } from 'node:timers/promises';

import { z } from 'zod';

const ANSWER_MILLISECONDS = 60_000;
const TIME_BETWEEN_QUESTIONS = 10_000;
const QUESTIONS = 12;
const DEPLOY_MINUTES = 15;
const ASK_AGAIN: readonly number[] = [408, 429];

const RunStatus = {
    Running: 'running',
    Done: 'done',
    Error: 'error',
    Cancelled: 'cancelled',
} as const;

const runsSchema = z.array(
    z.object({
        deploymentId: z.string().min(1),
        status: z.enum(RunStatus),
        title: z.string(),
    }),
);

type Run = z.infer<typeof runsSchema>[number];

const environmentSchema = z.object({
    applications: z.array(
        z.object({ applicationId: z.string().min(1), name: z.string() }),
    ),
    env: z.string(),
    postgres: z.array(
        z.object({ name: z.string(), postgresId: z.string().min(1) }),
    ),
});

const applicationSchema = z.object({
    appName: z.string().min(1),
    args: z.unknown(),
    description: z.string().nullable(),
    dockerImage: z.string().nullable(),
    env: z.unknown(),
    healthCheckSwarm: z.unknown(),
    logDriverSwarm: z.unknown(),
    memoryLimit: z.unknown(),
    networkSwarm: z.unknown(),
    replicas: z.unknown(),
    restartPolicySwarm: z.unknown(),
    rollbackConfigSwarm: z.unknown(),
    stopGracePeriodSwarm: z.unknown(),
    ulimitsSwarm: z.unknown(),
    updateConfigSwarm: z.unknown(),
    domains: z.array(
        z.object({
            certificateType: z.string(),
            customCertResolver: z.string().nullable(),
            domainId: z.string().min(1),
            enabled: z.boolean(),
            host: z.string(),
            https: z.boolean(),
            middlewares: z
                .array(z.string())
                .nullable()
                .transform((names) => names ?? []),
            path: z.string().nullable(),
            port: z.number().nullable(),
        }),
    ),
    mounts: z.array(
        z.object({
            content: z.string().nullable(),
            mountId: z.string().min(1),
            mountPath: z.string(),
            type: z.string(),
            volumeName: z.string().nullable(),
        }),
    ),
    redirects: z.array(
        z.object({
            permanent: z.boolean(),
            regex: z.string(),
            replacement: z.string(),
        }),
    ),
});

export type DokployApplication = z.infer<typeof applicationSchema>;

const networksSchema = z.array(
    z.object({
        attachable: z.boolean(),
        driver: z.string(),
        internal: z.boolean(),
        name: z.string(),
    }),
);

export type DokployNetwork = z.infer<typeof networksSchema>[number];

const databaseSchema = z.object({
    appName: z.string().min(1),
    backups: z.array(
        z.object({
            backupId: z.string().min(1),
            customName: z.string().nullable(),
            database: z.string(),
            enabled: z.boolean().nullable(),
            keepLatestCount: z.number().nullable(),
            schedule: z.string(),
        }),
    ),
});

export type DokployDatabase = z.infer<typeof databaseSchema>;

const volumeCopiesSchema = z.array(
    z.object({
        cronExpression: z.string(),
        enabled: z.boolean().nullable(),
        keepLatestCount: z.number().nullable(),
        name: z.string(),
        volumeName: z.string(),
    }),
);

export type VolumeCopy = z.infer<typeof volumeCopiesSchema>[number];

const destinationsSchema = z.array(
    z.object({ destinationId: z.string().min(1) }),
);

const schedulesSchema = z.array(
    z.object({
        command: z.string(),
        cronExpression: z.string(),
        enabled: z.boolean(),
        name: z.string(),
        scheduleId: z.string().min(1),
    }),
);

export type DokploySchedule = z.infer<typeof schedulesSchema>[number];

const containersSchema = z.array(
    z.object({ currentState: z.string(), state: z.string() }),
);

const createdSchema = z.object({ applicationId: z.string().min(1) });
const createdDatabaseSchema = z.object({ postgresId: z.string().min(1) });

export class ReleaseProblem extends Error {}

type Send = (address: string, request: RequestInit) => Promise<Response>;

interface DokployParts {
    readonly address: string;
    readonly key: string;
    readonly send?: Send;
    readonly wait?: (milliseconds: number) => Promise<unknown>;
}

export class Dokploy {
    readonly #address: string;
    readonly #key: string;
    readonly #send: Send;
    readonly #wait: (milliseconds: number) => Promise<unknown>;

    constructor({
        address,
        key,
        send = (target, request) => fetch(target, request),
        wait = sleep,
    }: DokployParts) {
        this.#address = address.replace(/\/+$/, '');
        this.#key = key;
        this.#send = send;
        this.#wait = wait;
    }

    readEnvironment(environmentId: string) {
        return this.#ask('environment.one', { environmentId }, environmentSchema);
    }

    readApplication(applicationId: string): Promise<DokployApplication> {
        return this.#ask('application.one', { applicationId }, applicationSchema);
    }

    readDatabase(postgresId: string): Promise<DokployDatabase> {
        return this.#ask('postgres.one', { postgresId }, databaseSchema);
    }

    readVolumeCopies(applicationId: string): Promise<readonly VolumeCopy[]> {
        return this.#ask(
            'volumeBackups.list',
            { id: applicationId, volumeBackupType: 'application' },
            volumeCopiesSchema,
        );
    }

    async readDestination(): Promise<string> {
        const [only, ...others] = await this.#ask(
            'destination.all',
            {},
            destinationsSchema,
        );
        if (only === undefined || others.length > 0) {
            throw new ReleaseProblem(
                'Dokploy must have exactly one place for copies',
            );
        }
        return only.destinationId;
    }

    readNetworks(): Promise<readonly DokployNetwork[]> {
        return this.#ask('network.all', {}, networksSchema);
    }

    readSchedules(applicationId: string): Promise<readonly DokploySchedule[]> {
        return this.#ask(
            'schedule.list',
            { id: applicationId, scheduleType: 'application' },
            schedulesSchema,
        );
    }

    readProxyFile(path: string): Promise<string | null> {
        return this.#ask(
            'settings.readTraefikFile',
            { path },
            z.string().nullable(),
        );
    }

    readLog(runId: string): Promise<string> {
        return this.#ask(
            'deployment.readLogs',
            { deploymentId: runId },
            z.string(),
        );
    }

    async create(fields: object): Promise<string> {
        const answer = await this.#tell('application.create', fields);
        const created = createdSchema.safeParse(answer);
        if (!created.success) {
            throw new ReleaseProblem('Dokploy made an application without an id');
        }
        return created.data.applicationId;
    }

    async createDatabase(fields: object): Promise<string> {
        const answer = await this.#tell('postgres.create', fields);
        const created = createdDatabaseSchema.safeParse(answer);
        if (!created.success) {
            throw new ReleaseProblem('Dokploy made a database without an id');
        }
        return created.data.postgresId;
    }

    async change(
        path:
            | 'application.update'
            | 'backup.create'
            | 'domain.create'
            | 'domain.update'
            | 'environment.update'
            | 'mounts.create'
            | 'mounts.update'
            | 'network.create'
            | 'postgres.update'
            | 'redirects.create'
            | 'schedule.create'
            | 'schedule.update'
            | 'settings.updateTraefikFile'
            | 'volumeBackups.create',
        fields: object,
    ): Promise<void> {
        await this.#tell(path, fields);
    }

    async isDeploying(applicationId: string): Promise<boolean> {
        const runs = await this.#readDeploys(applicationId);
        return runs.some(({ status }) => status === RunStatus.Running);
    }

    async deploy(applicationId: string, title: string): Promise<void> {
        const answered = await this.#start('application.deploy', {
            applicationId,
            title,
        });
        await this.#waitFor({
            answered,
            find: async () =>
                (await this.#readDeploys(applicationId)).find(
                    (run) => run.title === title,
                ),
            minutes: DEPLOY_MINUTES,
            what: 'The deploy',
        });
    }

    runSchedule(scheduleId: string, minutes: number): Promise<string> {
        return this.#run({
            fields: { scheduleId },
            id: scheduleId,
            minutes,
            path: 'schedule.runManually',
            type: 'schedule',
            what: 'The command',
        });
    }

    async makeCopy(backupId: string, minutes: number): Promise<void> {
        await this.#run({
            fields: { backupId },
            id: backupId,
            minutes,
            path: 'backup.manualBackupPostgres',
            type: 'backup',
            what: 'The copy',
        });
    }

    async #run({
        fields,
        id,
        minutes,
        path,
        type,
        what,
    }: {
        fields: object;
        id: string;
        minutes: number;
        path: string;
        type: 'backup' | 'schedule';
        what: string;
    }): Promise<string> {
        const before = new Set(
            (await this.#readRunsOf(id, type)).map(
                ({ deploymentId }) => deploymentId,
            ),
        );
        const answered = await this.#start(path, fields);
        return this.#waitFor({
            answered,
            find: async () =>
                (await this.#readRunsOf(id, type)).find(
                    ({ deploymentId }) => !before.has(deploymentId),
                ),
            minutes,
            what,
        });
    }

    async stop(applicationId: string): Promise<void> {
        await this.#tell('application.stop', { applicationId });
    }

    async waitUntilUp(appName: string): Promise<void> {
        await this.#waitUntil(
            async () => (await this.#countUp(appName)) > 0,
            'The program did not start',
        );
    }

    async waitUntilStopped(
        appName: string,
        knownUpName: string,
    ): Promise<void> {
        await this.#waitUntil(
            async () =>
                (await this.#countUp(appName)) === 0 &&
                (await this.#countUp(knownUpName)) > 0,
            'It is not certain that the program stopped',
        );
    }

    async #countUp(appName: string): Promise<number> {
        const containers = await this.#ask(
            'docker.getServiceContainersByAppName',
            { appName },
            containersSchema,
        );
        return containers.filter(({ currentState }) =>
            currentState.startsWith('Running'),
        ).length;
    }

    async #waitUntil(
        isSo: () => Promise<boolean>,
        problem: string,
    ): Promise<void> {
        for (let look = 0; look < 3 * QUESTIONS; look += 1) {
            if (await isSo()) {
                return;
            }
            await this.#wait(TIME_BETWEEN_QUESTIONS);
        }
        throw new ReleaseProblem(problem);
    }

    async #waitFor({
        answered,
        find,
        minutes,
        what,
    }: {
        answered: boolean;
        find: () => Promise<Run | undefined>;
        minutes: number;
        what: string;
    }): Promise<string> {
        const looks = (minutes * 60_000) / TIME_BETWEEN_QUESTIONS;
        for (let look = 0; look < looks; look += 1) {
            const run = await find();
            if (run?.status === RunStatus.Done) {
                return run.deploymentId;
            }
            if (run !== undefined && run.status !== RunStatus.Running) {
                throw new ReleaseProblem(`${what} failed`);
            }
            if (run === undefined && !answered && look >= QUESTIONS) {
                throw new ReleaseProblem(`${what} never started`);
            }
            await this.#wait(TIME_BETWEEN_QUESTIONS);
        }
        throw new ReleaseProblem(`${what} took more than ${minutes} minutes`);
    }

    #readDeploys(applicationId: string): Promise<readonly Run[]> {
        return this.#ask('deployment.all', { applicationId }, runsSchema);
    }

    #readRunsOf(id: string, type: string): Promise<readonly Run[]> {
        return this.#ask(
            'deployment.allByType',
            { id, type },
            runsSchema,
        );
    }

    async #ask<T>(
        path: string,
        question: Readonly<Record<string, string>>,
        schema: z.ZodType<T>,
    ): Promise<T> {
        const words = new URLSearchParams(question).toString();
        for (let asked = 0; asked < QUESTIONS; asked += 1) {
            const answer = await this.#request(`${path}?${words}`, {
                method: 'GET',
            });
            if (answer.isGood) {
                const read = schema.safeParse(answer.body);
                if (!read.success) {
                    throw new ReleaseProblem(
                        `Dokploy answers ${path} in another shape`,
                    );
                }
                return read.data;
            }
            if (answer.isRefused) {
                throw new ReleaseProblem(`Dokploy refuses ${path}`);
            }
            await this.#wait(TIME_BETWEEN_QUESTIONS);
        }
        throw new ReleaseProblem(`Dokploy does not answer ${path}`);
    }

    async #tell(path: string, fields: object): Promise<unknown> {
        const answer = await this.#post(path, fields);
        if (!answer.isGood) {
            throw new ReleaseProblem(`Dokploy did not confirm ${path}`);
        }
        return answer.body;
    }

    async #start(path: string, fields: object): Promise<boolean> {
        const answer = await this.#post(path, fields);
        if (answer.isRefused) {
            throw new ReleaseProblem(`Dokploy refuses ${path}`);
        }
        return answer.isGood;
    }

    #post(path: string, fields: object) {
        return this.#request(path, {
            body: JSON.stringify(fields),
            method: 'POST',
        });
    }

    async #request(
        path: string,
        request: RequestInit,
    ): Promise<{ body: unknown; isGood: boolean; isRefused: boolean }> {
        try {
            const response = await this.#send(`${this.#address}/api/${path}`, {
                ...request,
                headers: {
                    'content-type': 'application/json',
                    'x-api-key': this.#key,
                },
                signal: AbortSignal.timeout(ANSWER_MILLISECONDS),
            });
            const text = await response.text();
            return {
                body: response.ok && text !== '' ? JSON.parse(text) : null,
                isGood: response.ok,
                isRefused:
                    response.status >= 400 &&
                    response.status < 500 &&
                    !ASK_AGAIN.includes(response.status),
            };
        } catch {
            return { body: null, isGood: false, isRefused: false };
        }
    }
}
