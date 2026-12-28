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
import { captureError } from '@minomarkt/observability/logger';
import { Id } from '@minomarkt/shared/shapes/basics';
import { ActorInput } from '@minomarkt/shared/shapes/staff';
import { ActorKind } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { subHours, subMinutes } from 'date-fns';
import { z } from 'zod';

import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { cancel, mayPrint, release } from '~/modules/printing/job-machine';
import { PrintRefusal } from '~/modules/printing/refusals';
import type { NewJob } from '~/modules/printing/service';
import { logAction } from '~/workflows/access/log-action';
import { refusePrint } from '~/workflows/documents/receipt-source';
import { orRefuse } from '~/workflows/orders/staff-step';

import { stopChangedJobs } from './handle-print-job';
import { readPrintContent } from './print-content';
import { printingOf, readPrintSettings } from './print-settings';

const FIRST = 'initial:';
const HOURS_BACK = 24;
const MINUTES_FOR_THE_LISTENER = 2;
const MOVED_WITHIN_MINUTES = 1;

export const PrintAgainInput = ActorInput.extend({
    orderId: Id,
    requestId: z.uuid(),
});
export type PrintAgainInput = z.infer<typeof PrintAgainInput>;

interface PrintReceiptInput {
    readonly asked: PrintAgainInput | null;
    readonly job: NewJob;
    readonly releases: boolean;
}

function firstRequestOf(orderId: string): string {
    return `${FIRST}${orderId}`;
}

const saveJob = createStep(
    'save-print-job',
    async (input: PrintReceiptInput, { container }) => {
        const printing = printingOf(container);
        const now = new Date();
        const { fingerprint, person, receipt, stationId } = input.job;
        const made = await printing.makeJob({ ...input.job, now });
        if (made.refusal === null) {
            return new StepResponse(
                { id: made.id },
                made.isNew ? made.id : null,
            );
        }
        const mayRelease =
            input.releases &&
            made.refusal === PrintRefusal.JobActive &&
            fingerprint !== null &&
            receipt !== null &&
            stationId !== null;
        if (!mayRelease) {
            return refusePrint(made.refusal);
        }
        const [waiting] = await printing.listPrintJobs(
            { id: made.id },
            { take: 1 },
        );
        const [own] =
            waiting && waiting.attempt > 0 && waiting.station_id !== null
                ? await printing.listPrintStations(
                      { id: waiting.station_id, on: true },
                      { select: ['id'], take: 1 },
                  )
                : [];
        const changed = await printing.changeJob(made.id, {
            person,
            receipt,
            step: (job) =>
                release(job, {
                    confirmed: false,
                    fingerprint,
                    now,
                    stationId: own?.id ?? stationId,
                }),
        });
        if (changed.refusal === null) {
            return new StepResponse({ id: made.id }, null);
        }
        return refusePrint(
            changed.refusal === PrintRefusal.CheckPrinter
                ? made.refusal
                : changed.refusal,
        );
    },
    async (id, { container }) => {
        if (id) {
            await printingOf(container).changeJob(id, {
                person: null,
                step: (job) => cancel(job, new Date()),
            });
        }
    },
);

const printReceipt = createWorkflow(
    'print-receipt',
    (input: WorkflowData<PrintReceiptInput>) => {
        const job = saveJob(input);
        when(
            'staff-asked-this-print',
            { input },
            (given) => given.input.asked?.actor.kind === ActorKind.Staff,
        ).then(() => {
            logAction(
                transform({ input, job }, (given) => {
                    const { asked } = given.input;
                    if (asked === null) {
                        throw new Error('Nobody asked this print.');
                    }
                    return {
                        action: StaffAction.PrintAgain,
                        channel: asked.channel,
                        details: {
                            jobId: given.job.id,
                            stationId: given.input.job.stationId ?? undefined,
                        },
                        key: asked.key,
                        person: asked.actor,
                        result: ActionResult.Done,
                        subject: asked.orderId,
                    };
                }),
            );
        });
        return new WorkflowResponse(job);
    },
);

export async function printFirst(
    scope: MedusaContainer,
    orderId: string,
): Promise<{ readonly id: string } | null> {
    const requestId = firstRequestOf(orderId);
    const [known] = await printingOf(scope).listPrintJobs(
        { order_id: orderId },
        { select: ['id'], take: 1 },
    );
    if (known) {
        return { id: known.id };
    }
    const content = await readPrintContent(scope, orderId);
    if (content === null) {
        return null;
    }
    const { automaticRelease, stationId } = await readPrintSettings(scope);
    const isReleased = automaticRelease && content.isPaid;
    const { result } = await printReceipt(scope).run({
        input: {
            asked: null,
            job: {
                fingerprint: isReleased ? content.fingerprint : null,
                isReleased,
                now: new Date(),
                orderId,
                person: null,
                receipt: isReleased ? content.receipt : null,
                requestId,
                stationId,
            },
            releases: false,
        },
    });
    await stopChangedJobs(scope, orderId);
    return result;
}

export async function printAgain(
    scope: MedusaContainer,
    question: PrintAgainInput,
): Promise<{ readonly id: string }> {
    const asked = PrintAgainInput.parse(question);
    const { actor, channel, orderId, requestId } = asked;
    return orRefuse(
        scope,
        {
            action: StaffAction.PrintAgain,
            actor,
            channel,
            subject: orderId,
        },
        async () => {
            await printingOf(scope).expireJobs(new Date());
            const content = await readPrintContent(scope, orderId);
            if (content === null) {
                return refusePrint(PrintRefusal.OrderNotPrintable);
            }
            const { automaticRelease, stationId } =
                await readPrintSettings(scope);
            if (stationId === null) {
                return refusePrint(PrintRefusal.NoStation);
            }
            const { result } = await printReceipt(scope).run({
                input: {
                    asked,
                    job: {
                        fingerprint: content.fingerprint,
                        isReleased: true,
                        now: new Date(),
                        orderId,
                        person:
                            actor.kind === ActorKind.Staff
                                ? actor.staffId
                                : null,
                        receipt: content.receipt,
                        requestId,
                        stationId,
                    },
                    releases: automaticRelease,
                },
            });
            return result;
        },
    );
}

export async function findOrdersWithoutPrint(
    scope: MedusaContainer,
    since: Date,
): Promise<string[]> {
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            {
                received_at: {
                    $gte: since,
                    $lte: subMinutes(new Date(), MINUTES_FOR_THE_LISTENER),
                },
            },
            {
                order: { received_at: 'ASC' },
                select: [
                    'id',
                    'created_at',
                    'order_id',
                    'received_at',
                    'state',
                ],
            },
        );
    const orderIds = records
        .filter(
            ({ created_at, received_at, state }) =>
                mayPrint(state) &&
                received_at !== null &&
                received_at >= subMinutes(created_at, MOVED_WITHIN_MINUTES),
        )
        .map(({ order_id }) => order_id);
    if (orderIds.length === 0) {
        return [];
    }
    const jobs = await printingOf(scope).listPrintJobs(
        { order_id: orderIds },
        { select: ['id', 'order_id'] },
    );
    const printed = new Set(jobs.map(({ order_id }) => order_id));
    return orderIds.filter((orderId) => !printed.has(orderId));
}

export async function catchUpPrinting(scope: MedusaContainer): Promise<void> {
    const now = new Date();
    await printingOf(scope).expireJobs(now);
    const missing = await findOrdersWithoutPrint(
        scope,
        subHours(now, HOURS_BACK),
    );
    for (const orderId of missing) {
        try {
            await printFirst(scope, orderId);
        } catch (error) {
            captureError(error);
        }
    }
}
