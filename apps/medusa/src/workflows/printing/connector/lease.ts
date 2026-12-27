import type { MedusaContainer } from '@medusajs/framework/types';
import { JobState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import {
    authorize,
    begin,
    extend,
    finish,
    type Job,
    JOB_MESSAGES,
    JOB_REFUSAL_TEXTS,
    JobRefusal,
    type JobStep,
    reject,
} from '~/modules/printing/job-machine';
import { hashSecret } from '~/modules/printing/stations';
import { requireOwnJob } from '~/modules/staff/access/print-station';
import { readPrintContent } from '~/workflows/printing/print-content';
import { printingOf } from '~/workflows/printing/print-settings';

const LONGEST_TEXT = 191;
const LONGEST_CODE = 64;
const CONTROL_SIGNS = /\p{Cc}+/gu;

export const ShortText = z
    .string()
    .max(LONGEST_TEXT)
    .transform((text) => text.replaceAll(CONTROL_SIGNS, ' ').trim());

export const Lease = z.object({
    attempt: z.coerce.number().int().positive(),
    jobId: z.uuid(),
    leaseToken: z.string().max(LONGEST_CODE),
});
export type Lease = z.infer<typeof Lease>;

export const Result = Lease.extend({
    message: ShortText,
    printerJobId: ShortText,
    status: z.enum(JobState),
});
export type Result = z.infer<typeof Result>;

interface LeasedJobInput {
    readonly attempt: number;
    readonly jobId: string;
    readonly leaseHash: string;
}

export type ConnectorAnswer =
    { readonly conflict: string } | { readonly conflict: null };

async function readLease(
    scope: MedusaContainer,
    stationId: string,
    { attempt, jobId, leaseToken }: Lease,
): Promise<LeasedJobInput> {
    await requireOwnJob(scope, stationId, jobId);
    return { attempt, jobId, leaseHash: hashSecret(leaseToken) };
}

async function changeLeasedJob(
    scope: MedusaContainer,
    { jobId, ...lease }: LeasedJobInput,
    step: (job: Job) => JobStep,
): Promise<ConnectorAnswer & { readonly job: Job | null }> {
    const changed = await printingOf(scope).changeJob(jobId, {
        person: null,
        step: (job) => {
            const refusal = authorize(job, lease);
            return refusal === null ? step(job) : { ok: false, refusal };
        },
    });
    if (changed.refusal === null) {
        return { conflict: null, job: changed.job };
    }
    const refusal =
        Object.values(JobRefusal).find((one) => one === changed.refusal) ??
        JobRefusal.Changed;
    return { conflict: JOB_REFUSAL_TEXTS[refusal], job: null };
}

export async function beginLeasedJob(
    scope: MedusaContainer,
    stationId: string,
    asked: Lease,
): Promise<ConnectorAnswer> {
    const lease = await readLease(scope, stationId, asked);
    const [queued] = await printingOf(scope).listPrintJobs(
        { id: lease.jobId },
        { select: ['id', 'order_id'], take: 1 },
    );
    const content = queued
        ? await readPrintContent(scope, queued.order_id)
        : null;
    const now = new Date();
    const { conflict, job } = await changeLeasedJob(scope, lease, (present) => {
        if (content === null) {
            return finish(present, {
                message: JOB_MESSAGES.orderGone,
                now,
                printerNumber: '',
                state: JobState.Failed,
            });
        }
        return present.fingerprint === content.fingerprint
            ? begin(present, now)
            : reject(present, now);
    });
    return {
        conflict:
            conflict === null && job && job.state !== JobState.Submitting
                ? job.message
                : conflict,
    };
}

export async function noteHeartbeat(
    scope: MedusaContainer,
    stationId: string,
    message: string,
    asked: Lease | null,
): Promise<ConnectorAnswer> {
    await printingOf(scope).noteStationSeen(stationId, new Date(), message);
    if (asked === null) {
        return { conflict: null };
    }
    const lease = await readLease(scope, stationId, asked);
    const { conflict } = await changeLeasedJob(scope, lease, (job) =>
        extend(job, new Date()),
    );
    return { conflict };
}

export async function finishLeasedJob(
    scope: MedusaContainer,
    stationId: string,
    { message, printerJobId, status, ...asked }: Result,
): Promise<ConnectorAnswer> {
    const lease = await readLease(scope, stationId, asked);
    const { conflict } = await changeLeasedJob(scope, lease, (job) =>
        finish(job, {
            message,
            now: new Date(),
            printerNumber: printerJobId,
            state: status,
        }),
    );
    return { conflict };
}
