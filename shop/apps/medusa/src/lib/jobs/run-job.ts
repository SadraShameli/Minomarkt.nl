import { join } from 'node:path';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { measureJob } from '@minomarkt/observing/measuring';
import { ProblemCode } from '@minomarkt/shared/problems';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { captureException } from '@sentry/bun';

import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { readSettings } from '~/modules/system/settings/read';
import { raiseAlertAlone } from '~/workflows/messages/raise-alert';
import { describeError } from '../describe-error.ts';
import { loadFolder } from '../load-folder.ts';
import { readProblem } from '../problem.ts';
import {
    dueTurn,
    isDaily,
    isTriedAgain,
    scheduleOf,
    turnByHand,
} from './dutch-clock.ts';
import { reportGoodTurn } from './heartbeat.ts';

const JOBS_FOLDER = join(__dirname, '../../jobs');
const FAILURES_BEFORE_ALERT = 3;
const LOCK_WAIT_SECONDS = 1;
const LOCK_SECONDS = 60;

export type JobResult = Readonly<Record<string, unknown>>;

export interface JobInput {
    readonly name: string;
    readonly times: string;
    readonly work: (scope: MedusaContainer) => Promise<JobResult | void>;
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
              | typeof JobOutcome.AlreadyRan
              | typeof JobOutcome.Unknown;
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
    captureException(fault, { tags: { job } });
    scope
        .resolve(ContainerRegistrationKeys.LOGGER)
        .error(`The job ${job} failed: ${error}`);
    await systemOf(scope).updateJobRuns({ id, error, finished_at: failedAt });
    try {
        await alertWhenBroken(scope, started, failedAt);
    } catch (cause) {
        captureException(
            new Error('The alert about a failed job was not queued', {
                cause,
            }),
            { tags: { job } },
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
    try {
        result = (await measureJob(job, () => work(scope))) ?? null;
    } catch (fault) {
        const error = await noteFailure(
            scope,
            { id, job, times, turn },
            fault,
        );
        return { outcome: JobOutcome.Failed, error };
    }
    await system.updateJobRuns({
        id,
        complete: true,
        finished_at: new Date(),
        result,
    });
    await reportGoodTurn(scope, job);
    return { outcome: JobOutcome.Done, result };
}

async function runAlone(
    scope: MedusaContainer,
    input: JobInput,
    turn: WantedTurn,
): Promise<JobAnswer> {
    let hasStarted = false;
    try {
        return await scope.resolve(Modules.LOCKING).execute(
            `job:${input.name}`,
            () => {
                hasStarted = true;
                return runTurn(scope, input, turn);
            },
            { expire: LOCK_SECONDS, timeout: LOCK_WAIT_SECONDS },
        );
    } catch (fault) {
        if (!hasStarted && readProblem(fault)?.code === ProblemCode.Busy) {
            return { outcome: JobOutcome.AlreadyRan };
        }
        throw fault;
    }
}

export function defineJob(input: JobInput): Job {
    const { name, times } = input;

    async function job(scope: MedusaContainer): Promise<void> {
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

    return Object.assign(job, {
        config: { name, schedule: scheduleOf(times) },
        runByHand: (scope: MedusaContainer) =>
            runAlone(scope, input, {
                turn: turnByHand(times, new Date()),
                repeatsFailed: true,
            }),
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
