import path from 'node:path';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { forNobody } from '@minomarkt/observability/caller';
import { noteJob } from '@minomarkt/observability/figures';
import { captureError } from '@minomarkt/observability/logger';
import { ProblemCode } from '@minomarkt/shared/problems';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { describeError } from '~/lib/describe-error';
import { loadFolder } from '~/lib/load-folder';
import { readProblem } from '~/lib/problem';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { readSettings } from '~/modules/system/settings/read';
import { raiseAlertAlone } from '~/workflows/messages/raise-alert';

import {
    dueTurn,
    isDaily,
    isTriedAgain,
    scheduleOf,
    turnByHand,
} from './dutch-clock';

const JOBS_FOLDER = path.join(__dirname, '../../jobs');
const FAILURES_BEFORE_ALERT = 3;
const LOCK_WAIT_SECONDS = 1;
const LOCK_SECONDS = 60;

export type JobResult = Readonly<Record<string, unknown>>;

export interface JobInput {
    readonly name: string;
    readonly times: string;
    readonly work: (
        scope: MedusaContainer,
    ) => Promise<JobResult> | Promise<void>;
}

export const JobOutcome = {
    Done: 'done',
    Failed: 'failed',
    AlreadyRan: 'already_ran',
    Unknown: 'unknown',
} as const;

export type JobOutcome = (typeof JobOutcome)[keyof typeof JobOutcome];

export type JobAnswer =
    | {
          readonly outcome: typeof JobOutcome.Done;
          readonly result: JobResult | null;
      }
    | { readonly outcome: typeof JobOutcome.Failed; readonly error: string }
    | {
          readonly outcome:
              typeof JobOutcome.AlreadyRan | typeof JobOutcome.Unknown;
      };

export type Job = {
    (scope: MedusaContainer): Promise<void>;
    readonly config: { readonly name: string; readonly schedule: string };
    readonly runByHand: (scope: MedusaContainer) => Promise<JobAnswer>;
    readonly times: string;
};

function systemOf(scope: MedusaContainer): SystemService {
    return scope.resolve<SystemService>(SYSTEM_MODULE);
}

interface StartedTurn {
    readonly id: string;
    readonly job: string;
    readonly times: string;
    readonly turn: string;
}

async function findBrokenSince(
    scope: MedusaContainer,
    { id, job, times, turn }: StartedTurn,
    failedAt: Date,
): Promise<string | null> {
    if (isDaily(times)) {
        return isTriedAgain(times, turn, failedAt) ? null : id;
    }
    const system = systemOf(scope);
    const [lastGood] = await system.listJobRuns(
        { job, complete: true },
        { order: { started_at: 'DESC' }, take: 1 },
    );
    const failures = await system.listJobRuns(
        {
            job,
            complete: false,
            finished_at: { $ne: null },
            ...(lastGood && { started_at: { $gt: lastGood.started_at } }),
        },
        { order: { started_at: 'ASC' }, take: FAILURES_BEFORE_ALERT },
    );
    return failures.length < FAILURES_BEFORE_ALERT
        ? null
        : (failures[0]?.id ?? null);
}

async function alertWhenBroken(
    scope: MedusaContainer,
    started: StartedTurn,
    failedAt: Date,
): Promise<void> {
    const event = await findBrokenSince(scope, started, failedAt);
    if (event === null) {
        return;
    }
    const { job } = started;
    await raiseAlertAlone(scope).run({
        input: {
            kind: AlertKind.JobFailed,
            subject: { type: 'job', id: job, event },
            values: { job, part: null, failedAt: failedAt.toISOString() },
        },
    });
}

async function noteFailure(
    scope: MedusaContainer,
    started: StartedTurn,
    fault: unknown,
): Promise<string> {
    const { id, job } = started;
    const error = describeError(fault);
    const failedAt = new Date();
    captureError(fault, { tag: `job ${job}` });
    scope
        .resolve(ContainerRegistrationKeys.LOGGER)
        .error(`The job ${job} failed: ${error}`);
    await systemOf(scope).updateJobRuns({ id, error, finished_at: failedAt });
    try {
        await alertWhenBroken(scope, started, failedAt);
    } catch (error) {
        captureError(
            new Error('The alert about a failed job was not queued', {
                cause: error,
            }),
            { tag: `job ${job}` },
        );
    }
    return error;
}

interface WantedTurn {
    readonly repeatsFailed: boolean;
    readonly turn: string;
}

async function runTurn(
    scope: MedusaContainer,
    { name: job, times, work }: JobInput,
    { repeatsFailed, turn }: WantedTurn,
): Promise<JobAnswer> {
    const system = systemOf(scope);
    const id = await system.claimJobRun({
        isAlone: true,
        job,
        repeatsFailed,
        turn,
    });
    if (id === null) {
        return { outcome: JobOutcome.AlreadyRan };
    }
    let result: JobResult | null;
    const startedAt = performance.now();
    const note = (outcome: JobOutcome): void =>
        noteJob(job, outcome, (performance.now() - startedAt) / 1000);
    try {
        result = (await work(scope)) ?? null;
        note(JobOutcome.Done);
    } catch (error) {
        note(JobOutcome.Failed);
        const text = await noteFailure(scope, { id, job, times, turn }, error);
        return { outcome: JobOutcome.Failed, error: text };
    }
    await system.updateJobRuns({
        id,
        complete: true,
        finished_at: new Date(),
        result,
    });
    return { outcome: JobOutcome.Done, result };
}

async function runAlone(
    scope: MedusaContainer,
    input: JobInput,
    turn: WantedTurn,
): Promise<JobAnswer> {
    const run = { hasStarted: false };
    try {
        return await scope.resolve(Modules.LOCKING).execute(
            `job:${input.name}`,
            () => {
                run.hasStarted = true;
                return runTurn(scope, input, turn);
            },
            { expire: LOCK_SECONDS, timeout: LOCK_WAIT_SECONDS },
        );
    } catch (error) {
        if (!run.hasStarted && readProblem(error)?.code === ProblemCode.Busy) {
            return { outcome: JobOutcome.AlreadyRan };
        }
        throw error;
    }
}

export function defineJob(input: JobInput): Job {
    const { name, times } = input;

    async function runWhenDue(scope: MedusaContainer): Promise<void> {
        const { jobsStopped } = await readSettings(SettingGroup.Running, {
            fresh: true,
        });
        const turn = jobsStopped ? null : dueTurn(times, new Date());
        if (turn !== null) {
            await runAlone(scope, input, {
                repeatsFailed: isDaily(times),
                turn,
            });
        }
    }

    function job(scope: MedusaContainer): Promise<void> {
        return forNobody(async () => {
            try {
                await runWhenDue(scope);
            } catch (error) {
                captureError(error, { tag: `job ${name}` });
                throw error;
            }
        });
    }

    return Object.assign(job, {
        config: { name, schedule: scheduleOf(times) },
        runByHand: (scope: MedusaContainer) =>
            forNobody(() =>
                runAlone(scope, input, {
                    turn: turnByHand(times, new Date()),
                    repeatsFailed: true,
                }),
            ),
        times,
    });
}

function isJob(value: unknown): value is Job {
    return typeof value === 'function' && 'runByHand' in value;
}

export async function loadJobs(): Promise<Job[]> {
    return (await loadFolder(JOBS_FOLDER)).filter(isJob);
}

export async function runJobOnce(
    scope: MedusaContainer,
    name: string,
): Promise<JobAnswer> {
    const job = (await loadJobs()).find(({ config }) => config.name === name);
    return job ? job.runByHand(scope) : { outcome: JobOutcome.Unknown };
}
