import type { MedusaContainer } from '@medusajs/framework/types';
import { JobState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import {
    authorize,
    type Job,
    JOB_REFUSAL_TEXTS,
    JobRefusal,
    type JobStep,
} from '../../../modules/printing/job-machine.ts';
import { hashSecret } from '../../../modules/printing/stations.ts';
import { requireOwnJob } from '../../../modules/staff/access/print-station.ts';
import { printingOf } from '../print-settings.ts';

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

export interface LeasedJobInput {
    readonly attempt: number;
    readonly jobId: string;
    readonly leaseHash: string;
}

export type ConnectorAnswer =
    | { readonly conflict: string }
    | { readonly conflict: null };

export async function readLease(
    scope: MedusaContainer,
    stationId: string,
    { attempt, jobId, leaseToken }: Lease,
): Promise<LeasedJobInput> {
    await requireOwnJob(scope, stationId, jobId);
    return { attempt, jobId, leaseHash: hashSecret(leaseToken) };
}

export async function changeLeasedJob(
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
