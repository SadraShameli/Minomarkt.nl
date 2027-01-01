import type { MedusaContainer } from '@medusajs/framework/types';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    DocumentKind,
    JobState,
    RefundState,
} from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';
import { subDays, subMinutes } from 'date-fns';

import { doEach, doEachTogether } from '~/lib/do-each';
import { defineJob, type JobResult } from '~/lib/jobs/run-job';
import { DOCUMENTS_MODULE } from '~/modules/documents/index';
import type { DocumentsService } from '~/modules/documents/service';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import {
    hasReceiptMail,
    mailReceipt,
    makeRefundReceipt,
    readOrdersWithReceiptMail,
} from '~/workflows/documents/receipt-mail';
import { isFromThisShop, readMailStart } from '~/workflows/messages/mail-start';
import {
    stopChangedJobs,
    stopJobsOfStation,
} from '~/workflows/printing/handle-print-job';
import {
    findOrdersWithoutPrint,
    printFirst,
} from '~/workflows/printing/print-receipt';
import { printingOf } from '~/workflows/printing/print-settings';

const DAYS_BACK = 7;
const MINUTES_FOR_THE_LISTENER = 2;

type Work = () => Promise<unknown>;

async function findPrints(
    scope: MedusaContainer,
    since: Date,
): Promise<Work[]> {
    const orderIds = await findOrdersWithoutPrint(scope, since);
    return orderIds.map((orderId) => () => printFirst(scope, orderId));
}

async function findWaiting(scope: MedusaContainer, now: Date): Promise<Work[]> {
    const printing = printingOf(scope);
    await printing.expireJobs(now);
    const jobs = await printing.listPrintJobs(
        { state: [JobState.Held, JobState.Queued, JobState.Failed] },
        { select: ['id', 'order_id', 'state'] },
    );
    if (jobs.length === 0) {
        return [];
    }
    const open = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            {
                order_id: [...new Set(jobs.map(({ order_id }) => order_id))],
                state: [...TO_BE_PICKED_UP],
            },
            { select: ['id', 'order_id'], take: null },
        );
    const inTheShop = new Set(open.map(({ order_id }) => order_id));
    const orderIds = jobs
        .filter(
            ({ order_id, state }) =>
                state === JobState.Queued || !inTheShop.has(order_id),
        )
        .map(({ order_id }) => order_id);
    return [...new Set(orderIds)].map(
        (orderId) => () => stopChangedJobs(scope, orderId),
    );
}

async function findGoneStations(scope: MedusaContainer): Promise<Work[]> {
    const printing = printingOf(scope);
    const gone = await printing.listPrintStations(
        { on: false },
        { select: ['id'] },
    );
    if (gone.length === 0) {
        return [];
    }
    const queued = await printing.listPrintJobs(
        { state: JobState.Queued, station_id: gone.map(({ id }) => id) },
        { select: ['id', 'station_id'] },
    );
    const stationIds = new Set(
        queued.flatMap(({ station_id: id }) => (id === null ? [] : [id])),
    );
    return [...stationIds].map((id) => () => stopJobsOfStation(scope, id));
}

async function findRefunds(
    scope: MedusaContainer,
    since: Date,
    until: Date,
): Promise<Work[]> {
    const done = await scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .listRefundRecords({
            done_at: { $gte: since, $lte: until },
            state: RefundState.Done,
        });
    const refunds = done.filter(({ created_at, done_at }) =>
        isFromThisShop(created_at, done_at),
    );
    if (refunds.length === 0) {
        return [];
    }
    const [documents, partStart, fullStart] = await Promise.all([
        scope.resolve<DocumentsService>(DOCUMENTS_MODULE).listDocuments(
            {
                kind: DocumentKind.RefundReceipt,
                refund_id: refunds.map(({ id }) => id),
            },
            { select: ['id', 'refund_id'] },
        ),
        readMailStart(scope, since, MessageKind.ReceiptPartRefunded),
        readMailStart(scope, since, MessageKind.ReceiptRefunded),
    ]);
    const mailStart = partStart ?? fullStart;
    const missing = await Promise.all(
        refunds.map(async (refund) => {
            const document = documents.find(
                ({ refund_id }) => refund_id === refund.id,
            );
            const isMailDue =
                mailStart !== null &&
                refund.done_at !== null &&
                refund.done_at >= mailStart;
            const isComplete =
                document !== undefined &&
                (!isMailDue ||
                    (await hasReceiptMail(
                        scope,
                        refund.order_id,
                        document.id,
                    )));
            return isComplete ? [] : [refund];
        }),
    );
    return missing.flat().map(
        ({ id, order_id: orderId }) =>
            () =>
                makeRefundReceipt(scope, orderId, id),
    );
}

async function findMails(
    scope: MedusaContainer,
    since: Date,
    until: Date,
): Promise<Work[]> {
    const start = await readMailStart(scope, since, MessageKind.Receipt);
    if (start === null) {
        return [];
    }
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({ picked_up_at: { $gte: start, $lte: until } });
    const orderIds = records
        .filter(({ created_at, received_at }) =>
            isFromThisShop(created_at, received_at),
        )
        .map(({ order_id }) => order_id);
    if (orderIds.length === 0) {
        return [];
    }
    const mailed = await readOrdersWithReceiptMail(scope, orderIds);
    return orderIds
        .filter((orderId) => !mailed.has(orderId))
        .map((orderId) => () => mailReceipt(scope, orderId));
}

export async function findMissingDocuments(
    scope: MedusaContainer,
): Promise<JobResult> {
    const now = new Date();
    const since = subDays(now, DAYS_BACK);
    const until = subMinutes(now, MINUTES_FOR_THE_LISTENER);
    let checked = 0;
    await doEach(
        [
            () => findPrints(scope, since),
            () => findWaiting(scope, now),
            () => findGoneStations(scope),
            () => findRefunds(scope, since, until),
            () => findMails(scope, since, until),
        ],
        async (find) => {
            const done = await doEachTogether(await find(), (work) => work());
            checked += done;
        },
    );
    return { checked };
}

const job = defineJob({
    name: 'missing-documents',
    times: '*/15 * * * *',
    work: findMissingDocuments,
});

export default job;

export const config = job.config;
