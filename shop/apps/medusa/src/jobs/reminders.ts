import type { MedusaContainer } from '@medusajs/framework/types';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { RefundState } from '@minomarkt/shared/values/order';
import { max, min, subDays, subMinutes } from 'date-fns';

import { doEach, doTogether } from '../lib/do-each.ts';
import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { PAYMENTS_MODULE } from '../modules/payments/index.ts';
import type { PaymentsService } from '../modules/payments/service.ts';
import { SYSTEM_MODULE } from '../modules/system/index.ts';
import type { SystemService } from '../modules/system/service.ts';
import {
    isFromThisShop,
    readMailStart,
} from '../workflows/messages/mail-start.ts';
import {
    subjectText,
    SubjectType,
} from '../workflows/messages/person-message.ts';
import { queueRefundMessage } from '../workflows/order-messages/queue-refund-message.ts';
import { refundMessageKey } from '../workflows/order-messages/refund-message.ts';
import { sendReminders } from '../workflows/order-messages/send-reminders.ts';
import type { RefundRow } from '../workflows/refunds/refund-shares.ts';
import { sendStockAlerts } from '../workflows/stock-alerts/send-stock-alerts.ts';

const DAYS_BACK = 7;
const MINUTES_FOR_THE_LISTENER = 2;

const REFUND_KINDS = [
    MessageKind.OrderPartRefunded,
    MessageKind.OrderRefunded,
] as const;

function actionOf({ order_id: orderId, requested_at }: RefundRow): string {
    return `${orderId}:${requested_at.getTime()}`;
}

async function readRefunds(
    scope: MedusaContainer,
): Promise<readonly RefundRow[]> {
    const now = new Date();
    const since = subDays(now, DAYS_BACK);
    const starts = await Promise.all(
        REFUND_KINDS.map((kind) => readMailStart(scope, since, kind)),
    );
    const known = starts.filter((start) => start !== null);
    if (known.length === 0) {
        return [];
    }
    const refunds = await scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .listRefundRecords({
            requested_at: {
                $gte: max([since, min(known)]),
                $lte: subMinutes(now, MINUTES_FOR_THE_LISTENER),
            },
            state: [RefundState.AtMollie, RefundState.Done],
        });
    return refunds.filter(({ created_at, requested_at }) =>
        isFromThisShop(created_at, requested_at),
    );
}

async function findRefundsWithoutMail(
    scope: MedusaContainer,
): Promise<RefundRow[]> {
    const refunds = await readRefunds(scope);
    if (refunds.length === 0) {
        return [];
    }
    const messages = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages(
            {
                kind: [...REFUND_KINDS],
                subject: refunds.map(({ order_id: id }) =>
                    subjectText({ id, type: SubjectType.Order }),
                ),
            },
            { select: ['key'] },
        );
    const queued = new Set(messages.map(({ key }) => key));
    const told = new Set(
        refunds
            .filter(({ id, order_id: orderId }) =>
                REFUND_KINDS.some((kind) =>
                    queued.has(refundMessageKey(orderId, kind, id)),
                ),
            )
            .map(actionOf),
    );
    const open = new Map(
        refunds
            .filter((refund) => !told.has(actionOf(refund)))
            .map((refund) => [actionOf(refund), refund] as const),
    );
    return [...open.values()];
}

async function sendLostRefunds(scope: MedusaContainer): Promise<number> {
    return doEach(
        await findRefundsWithoutMail(scope),
        ({ id: refundId, order_id: orderId }) =>
            queueRefundMessage(scope).run({ input: { orderId, refundId } }),
    );
}

export function remindCustomers(scope: MedusaContainer): Promise<JobResult> {
    return doTogether({
        refunds: () => sendLostRefunds(scope),
        reminders: () => sendReminders(scope),
        stockAlerts: () => sendStockAlerts(scope),
    });
}

const reminders = defineJob({
    name: 'reminders',
    times: '*/5 * * * *',
    work: remindCustomers,
});

export default reminders;

export const config = reminders.config;
