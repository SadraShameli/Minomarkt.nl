import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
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

import { readPrintContent } from '../print-content.ts';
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

interface BeginInput extends LeasedJobInput {
    readonly fingerprint: string | null;
}

const beginStep = createStep(
    'begin-leased-job',
    async ({ fingerprint, ...lease }: BeginInput, { container }) => {
        const now = new Date();
        const { conflict, job } = await changeLeasedJob(
            container,
            lease,
            (present) => {
                if (fingerprint === null) {
                    return finish(present, {
                        message: JOB_MESSAGES.orderGone,
                        now,
                        printerNumber: '',
                        state: JobState.Failed,
                    });
                }
                return present.fingerprint === fingerprint
                    ? begin(present, now)
                    : reject(present, now);
            },
        );
        const answer: ConnectorAnswer =
            conflict === null && job && job.state !== JobState.Submitting
                ? { conflict: job.message }
                : { conflict };
        return new StepResponse(answer);
    },
);

const beginPrintJob = createWorkflow(
    'begin-print-job',
    (input: WorkflowData<BeginInput>) => new WorkflowResponse(beginStep(input)),
);

export async function beginLeasedJob(
    scope: MedusaContainer,
    stationId: string,
    asked: Lease,
): Promise<ConnectorAnswer> {
    const lease = await readLease(scope, stationId, asked);
    const [job] = await printingOf(scope).listPrintJobs(
        { id: lease.jobId },
        { select: ['id', 'order_id'], take: 1 },
    );
    const content = job ? await readPrintContent(scope, job.order_id) : null;
    const { result } = await beginPrintJob(scope).run({
        input: { ...lease, fingerprint: content?.fingerprint ?? null },
    });
    return result;
}

const extendStep = createStep(
    'extend-leased-job',
    async (lease: LeasedJobInput, { container }) => {
        const { conflict } = await changeLeasedJob(container, lease, (job) =>
            extend(job, new Date()),
        );
        const answer: ConnectorAnswer = { conflict };
        return new StepResponse(answer);
    },
);

const stationHeartbeat = createWorkflow(
    'station-heartbeat',
    (input: WorkflowData<LeasedJobInput>) =>
        new WorkflowResponse(extendStep(input)),
);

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
    const { result } = await stationHeartbeat(scope).run({
        input: await readLease(scope, stationId, asked),
    });
    return result;
}

interface FinishInput extends LeasedJobInput {
    readonly message: string;
    readonly printerNumber: string;
    readonly state: JobState;
}

const finishStep = createStep(
    'finish-leased-job',
    async (
        { message, printerNumber, state, ...lease }: FinishInput,
        { container },
    ) => {
        const { conflict } = await changeLeasedJob(container, lease, (job) =>
            finish(job, { message, now: new Date(), printerNumber, state }),
        );
        const answer: ConnectorAnswer = { conflict };
        return new StepResponse(answer);
    },
);

const finishPrintJob = createWorkflow(
    'finish-print-job',
    (input: WorkflowData<FinishInput>) =>
        new WorkflowResponse(finishStep(input)),
);

export async function finishLeasedJob(
    scope: MedusaContainer,
    stationId: string,
    { message, printerJobId, status, ...asked }: Result,
): Promise<ConnectorAnswer> {
    const { result } = await finishPrintJob(scope).run({
        input: {
            ...(await readLease(scope, stationId, asked)),
            message,
            printerNumber: printerJobId,
            state: status,
        },
    });
    return result;
}
