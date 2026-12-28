import type { MedusaContainer } from '@medusajs/framework/types';
import { addDays, addMinutes, dayOf, momentOf } from '@minomarkt/shared/dates';
import { subMilliseconds } from 'date-fns';

import { isDaily, nextTurn } from '~/lib/jobs/dutch-clock';
import {
    type JobForStaff,
    readJobs,
} from '~/workflows/messages/message-overview';

const LATE_AFTER_MINUTES = 60;
const LATE_AFTER_TURNS = 2;

export const JobHealth = {
    Failed: 'failed',
    Good: 'good',
    Late: 'late',
    Never: 'never',
    Stopped: 'stopped',
} as const;

export type JobHealth = (typeof JobHealth)[keyof typeof JobHealth];

export interface JobStatus {
    readonly error: string | null;
    readonly health: JobHealth;
    readonly lastGoodAt: string | null;
    readonly lastStartedAt: string | null;
    readonly name: string;
    readonly result: Readonly<Record<string, unknown>> | null;
    readonly seconds: number | null;
    readonly times: string;
}

function wantedSince(times: string, now: Date): Date {
    if (!isDaily(times)) {
        const next = nextTurn(times, now);
        const between = nextTurn(times, next).getTime() - next.getTime();
        return subMilliseconds(now, LATE_AFTER_TURNS * between);
    }
    const today = momentOf(dayOf(now), times);
    return addMinutes(today, LATE_AFTER_MINUTES) <= now
        ? today
        : momentOf(addDays(dayOf(now), -1), times);
}

function healthOf(
    { lastGoodRun, lastRun, times }: JobForStaff,
    { isStopped, now }: { readonly isStopped: boolean; readonly now: Date },
): JobHealth {
    if (isStopped) {
        return JobHealth.Stopped;
    }
    if (lastRun === null) {
        return JobHealth.Never;
    }
    if (lastRun.finished_at !== null && !lastRun.complete) {
        return JobHealth.Failed;
    }
    return lastGoodRun !== null &&
        lastGoodRun.started_at >= wantedSince(times, now)
        ? JobHealth.Good
        : JobHealth.Late;
}

export function judgeJob(
    job: JobForStaff,
    moment: { readonly isStopped: boolean; readonly now: Date },
): JobStatus {
    const { lastGoodRun, lastRun, name, times } = job;
    const end = lastRun?.finished_at ?? null;
    return {
        error: lastRun?.error ?? null,
        health: healthOf(job, moment),
        lastGoodAt: lastGoodRun?.started_at.toISOString() ?? null,
        lastStartedAt: lastRun?.started_at.toISOString() ?? null,
        name,
        result: lastGoodRun?.result ?? null,
        seconds:
            lastRun === null || end === null
                ? null
                : (end.getTime() - lastRun.started_at.getTime()) / 1000,
        times,
    };
}

export async function readJobStatus(
    scope: MedusaContainer,
    isStopped: boolean,
): Promise<JobStatus[]> {
    const now = new Date();
    return (await readJobs(scope)).map((job) =>
        judgeJob(job, { isStopped, now }),
    );
}
