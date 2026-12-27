import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { Actor, StaffPerson } from '@minomarkt/shared/shapes/staff';
import { JobState, OrderState } from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { subHours } from 'date-fns';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import {
    cancel,
    type Job,
    JOB_MESSAGES,
    type JobStep,
    reject,
    release,
} from '../../modules/printing/job-machine.ts';
import { PrintRefusal } from '../../modules/printing/refusals.ts';
import type { JobRow } from '../../modules/printing/service.ts';
import {
    askConfirmation,
    useConfirmation,
} from '../../modules/staff/access/confirm.ts';
import { actorOf } from '../../modules/staff/access/log.ts';
import { STAFF_MODULE } from '../../modules/staff/index.ts';
import type { StaffService } from '../../modules/staff/service.ts';
import { logAction } from '../access/log-action.ts';
import { refusePrint } from '../documents/receipt-source.ts';
import { orRefuse } from '../orders/staff-step.ts';
import { type PrintContent, readPrintContent } from './print-content.ts';
import { printingOf, readPrintSettings } from './print-settings.ts';

export const JobWork = {
    Cancel: 'cancel',
    Release: 'release',
    Retry: 'retry',
    Stop: 'stop',
} as const;

export type JobWork = (typeof JobWork)[keyof typeof JobWork];

const LOOK_AT_THE_PRINTER =
    'De printer kan deze bon al hebben afgedrukt. Controleer de printer en bevestig dat je opnieuw wilt versturen.';

const Confirmed = z.object({ attempt: z.int(), jobId: Id });

interface HandleJobInput {
    readonly actor: Actor;
    readonly channel: Channel;
    readonly confirmedAttempt: number | null;
    readonly content: Pick<PrintContent, 'fingerprint' | 'receipt'> | null;
    readonly from: JobState;
    readonly jobId: string;
    readonly key: string;
    readonly message?: string;
    readonly orderId: string;
    readonly stationId: string | null;
    readonly work: JobWork;
}

export interface JobQuestion {
    readonly channel?: Channel;
    readonly confirmation?: string;
    readonly jobId: string;
    readonly person: StaffPerson;
    readonly work: Exclude<JobWork, typeof JobWork.Stop>;
}

function takeStep(
    job: Job,
    { confirmedAttempt, content, message, stationId, work }: HandleJobInput,
    now: Date,
): JobStep {
    if (work === JobWork.Cancel) {
        return cancel(job, now, message);
    }
    if (work === JobWork.Stop) {
        return reject(job, now, message);
    }
    if (content === null || stationId === null) {
        throw new Error('A job is released with its content and station.');
    }
    const isChanged =
        job.fingerprint !== null && job.fingerprint !== content.fingerprint;
    if (isChanged && job.state !== JobState.Uncertain) {
        return { ok: false, refusal: PrintRefusal.ContentChanged };
    }
    return release(job, {
        confirmed: confirmedAttempt === job.attempt,
        fingerprint: content.fingerprint,
        now,
        stationId,
    });
}

const changeJobStep = createStep(
    'change-print-job',
    async (input: HandleJobInput, { container }) => {
        const { actor, content, jobId } = input;
        const now = new Date();
        const jobs: { after?: Job; before?: Job } = {};
        const changed = await printingOf(container).changeJob(jobId, {
            person: actor.kind === ActorKind.Staff ? actor.staffId : null,
            receipt: content?.receipt,
            step: (job) => {
                jobs.before = job;
                return takeStep(job, input, now);
            },
        });
        if (changed.refusal !== null) {
            return refusePrint(changed.refusal);
        }
        return new StepResponse(
            { id: jobId },
            jobs.before && {
                attempt: changed.job.attempt,
                before: { ...jobs.before, leaseUntil: null },
                jobId,
                state: changed.job.state,
            },
        );
    },
    async (undo, { container }) => {
        if (undo) {
            await printingOf(container).changeJob(undo.jobId, {
                person: null,
                step: (job) =>
                    job.state === undo.state && job.attempt === undo.attempt
                        ? { event: null, job: undo.before, ok: true }
                        : { ok: false, refusal: PrintRefusal.Changed },
            });
        }
    },
);

export const handlePrintJob = createWorkflow(
    'handle-print-job',
    (input: WorkflowData<HandleJobInput>) => {
        const job = changeJobStep(input);
        when(
            'staff-handles-this-job',
            { input },
            (given) => given.input.actor.kind === ActorKind.Staff,
        ).then(() => {
            logAction(
                transform({ input }, ({ input: asked }) => ({
                    action: StaffAction.PrintJob,
                    channel: asked.channel,
                    details: {
                        from: asked.from,
                        orderId: asked.orderId,
                        work: asked.work,
                    },
                    key: asked.key,
                    person: asked.actor,
                    result: ActionResult.Done,
                    subject: asked.jobId,
                })),
            );
        });
        return new WorkflowResponse(job);
    },
);

async function findJob(scope: MedusaContainer, id: string): Promise<JobRow> {
    const [job] = await printingOf(scope).listPrintJobs(
        { id },
        { relations: ['events'], take: 1 },
    );
    return job ?? throwProblem(ProblemCode.NotFound, {});
}

const BEEN_RELEASED: readonly JobState[] = [
    JobState.Queued,
    JobState.Claimed,
    JobState.Submitting,
    JobState.Submitted,
];

async function refuseSecond(
    scope: MedusaContainer,
    { events, state }: JobRow,
): Promise<never> {
    const released = events
        .filter((event) => event.state === JobState.Queued)
        .toSorted((one, other) => other.time.getTime() - one.time.getTime())[0];
    const [person] = released?.person
        ? await scope
              .resolve<StaffService>(STAFF_MODULE)
              .listStaffMembers({ id: released.person }, { take: 1 })
        : [];
    return throwProblem(ProblemCode.AlreadyDone, {
        at: released?.time.toISOString() ?? null,
        person: person?.name ?? null,
        state,
    });
}

async function readRelease(
    scope: MedusaContainer,
    job: JobRow,
    work: JobQuestion['work'],
): Promise<Pick<HandleJobInput, 'content' | 'stationId'>> {
    if (work === JobWork.Cancel) {
        return { content: null, stationId: null };
    }
    if (BEEN_RELEASED.includes(job.state)) {
        return refuseSecond(scope, job);
    }
    const content = await readPrintContent(scope, job.order_id);
    if (content === null) {
        return refusePrint(PrintRefusal.OrderNotPrintable);
    }
    const released = {
        fingerprint: content.fingerprint,
        receipt: content.receipt,
    };
    if (job.state === JobState.Uncertain && job.station_id !== null) {
        return { content: released, stationId: job.station_id };
    }
    const settings = await readPrintSettings(scope);
    const wanted =
        work === JobWork.Retry
            ? (job.station_id ?? settings.stationId)
            : settings.stationId;
    const [station] =
        wanted === null
            ? []
            : await printingOf(scope).listPrintStations(
                  { id: wanted, on: true },
                  { take: 1 },
              );
    return station
        ? { content: released, stationId: station.id }
        : refusePrint(PrintRefusal.NoStation);
}

async function stopIfStationIsGone(
    scope: MedusaContainer,
    stationId: string | null,
): Promise<void> {
    if (stationId === null) {
        return;
    }
    const [gone] = await printingOf(scope).listPrintStations(
        { id: stationId, on: false },
        { select: ['id'], take: 1 },
    );
    if (gone) {
        await stopJobsOfStation(scope, stationId);
    }
}

export async function handleJob(
    scope: MedusaContainer,
    {
        channel = Channel.Dashboard,
        confirmation,
        jobId: asked,
        person,
        work,
    }: JobQuestion,
): Promise<{ readonly id: string }> {
    const action = StaffAction.PrintJob;
    const confirmed =
        confirmation === undefined
            ? null
            : Confirmed.parse(
                  await useConfirmation(scope, person, confirmation, {
                      action,
                      channel,
                  }),
              );
    const jobId = Id.parse(asked);
    const actor = actorOf(person);
    const { job, prepared } = await orRefuse(
        scope,
        { action, actor, channel, subject: jobId },
        async () => {
            const found = await findJob(scope, jobId);
            return {
                job: found,
                prepared: await readRelease(scope, found, work),
            };
        },
    );
    if (
        work !== JobWork.Cancel &&
        job.state === JobState.Uncertain &&
        confirmed === null
    ) {
        return askConfirmation(
            scope,
            person,
            action,
            { attempt: job.attempt, jobId },
            [LOOK_AT_THE_PRINTER],
            { subject: jobId },
        );
    }
    return orRefuse(
        scope,
        { action, actor, channel, subject: jobId },
        async () => {
            const { result } = await handlePrintJob(scope).run({
                input: {
                    ...prepared,
                    actor,
                    channel,
                    confirmedAttempt:
                        confirmed?.jobId === jobId ? confirmed.attempt : null,
                    from: job.state,
                    jobId,
                    key: randomUUID(),
                    orderId: job.order_id,
                    work,
                },
            });
            await stopIfStationIsGone(scope, prepared.stationId);
            return result;
        },
    );
}

const NOT_IN_HAND: readonly JobState[] = [
    JobState.Held,
    JobState.Queued,
    JobState.Failed,
];

const HOURS_TO_LOOK_AT_A_FAULT = 1;

function isOver(state: OrderState): boolean {
    return state === OrderState.PickedUp || state === OrderState.NotPickedUp;
}

async function changeJobs(
    scope: MedusaContainer,
    jobs: readonly JobRow[],
    work: typeof JobWork.Cancel | typeof JobWork.Stop,
    message?: string,
): Promise<void> {
    for (const job of jobs) {
        await handlePrintJob(scope).run({
            input: {
                actor: { kind: ActorKind.System },
                channel: Channel.System,
                confirmedAttempt: null,
                content: null,
                from: job.state,
                jobId: job.id,
                key: `${work}:${job.id}:${job.attempt}`,
                message,
                orderId: job.order_id,
                stationId: null,
                work,
            },
        });
    }
}

export async function cancelJobsOfOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const jobs = await printingOf(scope).listPrintJobs({
        order_id: orderId,
        state: [...NOT_IN_HAND],
    });
    await changeJobs(scope, jobs, JobWork.Cancel);
}

export async function cancelUnprinted(
    scope: MedusaContainer,
    orderId: string,
    untouchedSince: Date = new Date(),
): Promise<void> {
    const jobs = await printingOf(scope).listPrintJobs({
        $or: [
            { state: JobState.Held },
            { state: JobState.Failed, updated_at: { $lte: untouchedSince } },
        ],
        order_id: orderId,
    });
    await changeJobs(scope, jobs, JobWork.Cancel, JOB_MESSAGES.done);
}

export async function stopJobsOfStation(
    scope: MedusaContainer,
    stationId: string,
): Promise<void> {
    const jobs = await printingOf(scope).listPrintJobs({
        state: JobState.Queued,
        station_id: stationId,
    });
    await changeJobs(scope, jobs, JobWork.Stop, JOB_MESSAGES.stationGone);
}

export async function stopChangedJobs(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const content = await readPrintContent(scope, orderId);
    if (content === null) {
        await cancelJobsOfOrder(scope, orderId);
        return;
    }
    const [record] = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({ order_id: orderId }, { take: 1 });
    if (record && isOver(record.state)) {
        await cancelUnprinted(
            scope,
            orderId,
            subHours(new Date(), HOURS_TO_LOOK_AT_A_FAULT),
        );
    }
    const queued = await printingOf(scope).listPrintJobs({
        order_id: orderId,
        state: JobState.Queued,
    });
    await changeJobs(
        scope,
        queued.filter(({ fingerprint }) => fingerprint !== content.fingerprint),
        JobWork.Stop,
    );
}
