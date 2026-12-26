import { join } from 'node:path';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { measureJob } from '@minomarkt/observing/measuring';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { captureException } from '@sentry/bun';

import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { raiseAlertAlone } from '../../workflows/messages/raise-alert.ts';
import { describeError } from '../describe-error.ts';
import { loadFolder } from '../load-folder.ts';
import { dueTurn, scheduleOf, turnByHand } from './dutch-clock.ts';
import { reportGoodTurn } from './heartbeat.ts';

const JOBS_FOLDER = join(__dirname, '../../jobs');
const FAILURES_BEFORE_ALERT = 3;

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

async function alertAfterFailures(
    scope: MedusaContainer,
    job: string,
    failedAt: Date,
): Promise<void> {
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
    const [first] = failures;
    if (!first || failures.length < FAILURES_BEFORE_ALERT) {
        return;
    }
    await raiseAlertAlone(scope).run({
        input: {
            kind: AlertKind.JobFailed,
            subject: { type: 'job', id: job, event: first.id },
            values: { job, part: null, failedAt: failedAt.toISOString() },
        },
    });
}

async function noteFailure(
    scope: MedusaContainer,
    { id, job }: { id: string; job: string },
    fault: unknown,
): Promise<string> {
    const error = describeError(fault);
    const failedAt = new Date();
    captureException(fault, { tags: { job } });
    scope
        .resolve(ContainerRegistrationKeys.LOGGER)
        .error(`The job ${job} failed: ${error}`);
    await systemOf(scope).updateJobRuns({ id, error, finished_at: failedAt });
    try {
        await alertAfterFailures(scope, job, failedAt);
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

async function runTurn(
    scope: MedusaContainer,
    { name: job, work }: JobInput,
    turn: { turn: string; repeatsFailed: boolean },
): Promise<JobAnswer> {
    const system = systemOf(scope);
    const id = await system.claimJobRun({ job, ...turn });
    if (id === null) {
        return { outcome: JobOutcome.AlreadyRan };
    }
    let result: JobResult | null;
    try {
        result = (await measureJob(job, () => work(scope))) ?? null;
    } catch (fault) {
        const error = await noteFailure(scope, { id, job }, fault);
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

export function defineJob(input: JobInput): Job {
    const { name, times } = input;

    async function job(scope: MedusaContainer): Promise<void> {
        const { jobsStopped } = await readSettings(SettingGroup.Running, {
            fresh: true,
        });
        const turn = jobsStopped ? null : dueTurn(times, new Date());
        if (turn !== null) {
            await runTurn(scope, input, { turn, repeatsFailed: false });
        }
    }

    return Object.assign(job, {
        config: { name, schedule: scheduleOf(times) },
        runByHand: (scope: MedusaContainer) =>
            runTurn(scope, input, {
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
