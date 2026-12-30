import type { MedusaContainer } from '@medusajs/framework/types';
import { CheckoutIssue } from '@minomarkt/emails/lib/alerts';
import { captureError } from '@minomarkt/observability/logger';
import { paymentAddress } from '@minomarkt/shared/payment-address';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    OrderState,
    PaymentState,
    type PayMethod,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { subHours, subMinutes } from 'date-fns';

import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { SubjectType } from '~/workflows/messages/person-message';
import {
    dashboardKey,
    raiseAlertAlone,
} from '~/workflows/messages/raise-alert';
import { sendAlerts } from '~/workflows/orders/alerts';
import { readOrderRecord } from '~/workflows/place/change-state';

import { type AttemptRow, readAttempts } from './attempts';
import type { SyncWork } from './sync-refunds';

const MINUTES_TO_PAY = 5;
const MINUTES_TO_START = 1;
const EARLY_RETURN_MS = 3000;
const CARD_INTERVAL_MS = 10 * 60 * 1000;

async function alreadySent(
    scope: MedusaContainer,
    key: string,
): Promise<boolean> {
    const [sent] = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages({ key }, { select: ['id'], take: 1 });
    return sent !== undefined;
}

export async function warnAboutCardForm(scope: MedusaContainer): Promise<void> {
    const kind = AlertKind.CardUnavailable;
    const subject = {
        type: kind,
        id: String(Math.floor(Date.now() / CARD_INTERVAL_MS)),
    };
    if (await alreadySent(scope, dashboardKey(kind, subject))) {
        return;
    }
    captureError(new Error('Mollie card form unavailable'), { tag: 'mollie' });
    await raiseAlertAlone(scope).run({ input: { kind, subject, values: {} } });
}

interface Warning {
    readonly orderId: string;
    readonly method: PayMethod | null;
    readonly issue: CheckoutIssue;
}

async function warn(
    scope: MedusaContainer,
    { orderId, method, issue }: Warning,
): Promise<void> {
    const kind = AlertKind.PaymentCheck;
    const subject = { type: SubjectType.Order, id: orderId, event: issue };
    if (await alreadySent(scope, dashboardKey(kind, subject))) {
        return;
    }
    const [order, [last]] = await Promise.all([
        readOrderRecord(scope, orderId),
        readAttempts(scope, orderId),
    ]);
    if (
        issue === CheckoutIssue.Unpaid &&
        (order.way_to_pay !== WayToPay.Online ||
            order.received_at !== null ||
            !last ||
            last.paid_at !== null ||
            last.state === PaymentState.Paid ||
            last.state === PaymentState.Pending)
    ) {
        return;
    }
    const way = method ?? last?.method ?? null;
    captureError(new Error(`Checkout ${issue}: ${way ?? 'mollie'}`), {
        fields: { orderId },
        tag: 'mollie',
    });
    await sendAlerts(scope, [
        {
            kind,
            subject,
            values: {
                alert: kind,
                checkout: { issue, method: way },
                orderId,
                number: String(order.visible_number),
                expectedCents: last?.amount_cents ?? 0,
                received: null,
            },
        },
    ]);
}

export async function warnDuringCheckout(
    scope: MedusaContainer,
    warning: Warning,
): Promise<void> {
    try {
        await warn(scope, warning);
    } catch {
        captureError(new Error('Could not queue a checkout warning'), {
            fields: { orderId: warning.orderId },
            tag: 'mollie',
        });
    }
}

export async function checkPaymentReturn(
    scope: MedusaContainer,
    orderId: string,
    redirectFailed: boolean,
    returnedAt: number,
): Promise<void> {
    const [last] = await readAttempts(scope, orderId);
    if (last?.state !== PaymentState.Open) {
        return;
    }
    const age = returnedAt - new Date(last.created_at).getTime();
    if (redirectFailed || (age >= 0 && age <= EARLY_RETURN_MS)) {
        await warnDuringCheckout(scope, {
            orderId,
            method: last.method,
            issue: redirectFailed
                ? CheckoutIssue.Redirect
                : CheckoutIssue.EarlyReturn,
        });
    }
}

type RecentAttempt = Pick<
    AttemptRow,
    'created_at' | 'paid_at' | 'state' | 'pay_address'
>;

export function checkoutIssue(
    attempts: readonly RecentAttempt[],
    now: Date,
): CheckoutIssue | null {
    const [last] = attempts;
    if (
        !last ||
        attempts.some(
            (row) =>
                row.paid_at !== null ||
                row.state === PaymentState.Paid ||
                row.state === PaymentState.Pending,
        )
    ) {
        return null;
    }
    if (last.state === PaymentState.Open && !paymentAddress(last.pay_address)) {
        return CheckoutIssue.Redirect;
    }
    if (
        last.state === PaymentState.Creating &&
        new Date(last.created_at) <= subMinutes(now, MINUTES_TO_START)
    ) {
        return CheckoutIssue.Start;
    }
    return new Date(last.created_at) <= subMinutes(now, MINUTES_TO_PAY)
        ? CheckoutIssue.Unpaid
        : null;
}

export async function planCheckoutWarnings(
    scope: MedusaContainer,
    now: Date,
): Promise<SyncWork[]> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const records = await orders.listOrderRecords(
        {
            channel: Channel.Site,
            placed_at: { $gte: subHours(now, 1) },
            way_to_pay: WayToPay.Online,
            state: [
                OrderState.WaitingForPayment,
                OrderState.PaymentExpired,
                OrderState.Cancelled,
            ],
        },
        { select: ['order_id', 'placed_at', 'state'] },
    );
    return records.map((record) => async () => {
        const orderId = record.order_id;
        const attempts = await readAttempts(scope, orderId);
        const missing =
            attempts.length === 0 &&
            record.state === OrderState.WaitingForPayment &&
            new Date(record.placed_at) <= subMinutes(now, MINUTES_TO_PAY);
        const issue = missing
            ? CheckoutIssue.Start
            : checkoutIssue(attempts, now);
        if (issue) {
            await warn(scope, {
                orderId,
                method: attempts[0]?.method ?? null,
                issue,
            });
        }
    });
}
