import type { MedusaContainer } from '@medusajs/framework/types';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    DocumentKind,
    JobState,
    RefundState,
} from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { max, subDays, subMinutes } from 'date-fns';

import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { DOCUMENTS_MODULE } from '../modules/documents/index.ts';
import type { DocumentsService } from '../modules/documents/service.ts';
import { ORDERS_MODULE } from '../modules/orders/index.ts';
import type { OrdersService } from '../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../modules/payments/index.ts';
import type { PaymentsService } from '../modules/payments/service.ts';
import { SYSTEM_MODULE } from '../modules/system/index.ts';
import type { SystemService } from '../modules/system/service.ts';
import { readSettings } from '../modules/system/settings/read.ts';
import {
    hasReceiptMail,
    mailReceipt,
    makeRefundReceipt,
} from '../workflows/documents/receipt-mail.ts';
import { stopChangedJobs } from '../workflows/printing/handle-print-job.ts';
import {
    findOrdersWithoutPrint,
    printFirst,
} from '../workflows/printing/print-receipt.ts';
import { printingOf } from '../workflows/printing/print-settings.ts';

const DAYS_BACK = 7;
const MINUTES_FOR_THE_LISTENER = 2;
const MOVED_WITHIN_MINUTES = 1;

type Work = () => Promise<unknown>;

function isFromThisShop(madeAt: Date, happenedAt: Date | null): boolean {
    return (
        happenedAt !== null &&
        happenedAt >= subMinutes(madeAt, MOVED_WITHIN_MINUTES)
    );
}

async function readMailStart(
    scope: MedusaContainer,
    since: Date,
    kind: MessageKind,
): Promise<Date | null> {
    const { kinds } = await readSettings(SettingGroup.Messages);
    if (!Object.entries(kinds).some(([name, on]) => name === kind && on)) {
        return null;
    }
    const [setting] = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listSettings({ group: SettingGroup.Messages }, { take: 1 });
    return setting ? max([since, setting.updated_at]) : null;
}

async function findPrints(
    scope: MedusaContainer,
    since: Date,
): Promise<Work[]> {
    const orderIds = await findOrdersWithoutPrint(scope, since);
    return orderIds.map((orderId) => () => printFirst(scope, orderId));
}

async function findWaiting(scope: MedusaContainer): Promise<Work[]> {
    const jobs = await printingOf(scope).listPrintJobs(
        { state: JobState.Queued },
        { select: ['id', 'order_id'] },
    );
    return [...new Set(jobs.map(({ order_id }) => order_id))].map(
        (orderId) => () => stopChangedJobs(scope, orderId),
    );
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
    return missing
        .flat()
        .map(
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
    return records
        .filter(({ created_at, received_at }) =>
            isFromThisShop(created_at, received_at),
        )
        .map(
            ({ order_id: orderId }) =>
                () =>
                    mailReceipt(scope, orderId),
        );
}

export async function findMissingDocuments(
    scope: MedusaContainer,
): Promise<JobResult> {
    const now = new Date();
    const since = subDays(now, DAYS_BACK);
    const until = subMinutes(now, MINUTES_FOR_THE_LISTENER);
    const works = (
        await Promise.all([
            findPrints(scope, since),
            findWaiting(scope),
            findRefunds(scope, since, until),
            findMails(scope, since, until),
        ])
    ).flat();
    const faults: unknown[] = [];
    for (const work of works) {
        try {
            await work();
        } catch (fault) {
            faults.push(fault);
        }
    }
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Some documents are still missing.');
    }
    return { checked: works.length };
}

const job = defineJob({
    name: 'missing-documents',
    times: '*/15 * * * *',
    work: findMissingDocuments,
});

export default job;

export const config = job.config;
