import type {
    Context,
    MedusaContainer,
    WorkflowTransaction,
} from '@medusajs/framework/types';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import type { AlertValues } from '@minomarkt/emails/lib/alerts';
import type { ShopOrder } from '@minomarkt/emails/lib/values';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { SubjectType } from '~/workflows/messages/person-message';
import {
    type AlertSubject,
    raiseAlertAlone,
} from '~/workflows/messages/raise-alert';

type OrderAlertKind =
    | typeof AlertKind.Chargeback
    | typeof AlertKind.LatePayment
    | typeof AlertKind.OrderCancelled
    | typeof AlertKind.OrderFailed
    | typeof AlertKind.OrderNew
    | typeof AlertKind.OutsideRefund
    | typeof AlertKind.PaidOnlineAfterAll
    | typeof AlertKind.PaymentCheck
    | typeof AlertKind.PaymentSentBack
    | typeof AlertKind.PointsFailed
    | typeof AlertKind.PointsNegative
    | typeof AlertKind.PointsShort
    | typeof AlertKind.PointsSkipped
    | typeof AlertKind.RefundFailed
    | typeof AlertKind.StockBelow
    | typeof AlertKind.StockLow
    | typeof AlertKind.StockOut
    | typeof AlertKind.WelcomeTwice;

interface AlertOf<Kind extends OrderAlertKind> {
    readonly kind: Kind;
    readonly subject: AlertSubject;
    readonly values: AlertValues<Kind>;
}

export type OrderAlert = {
    [Kind in OrderAlertKind]: AlertOf<Kind>;
}[OrderAlertKind];

export const NEVER_RECEIVED = 'never_received';

export function orderCancelledAlert(
    { orderId, shop }: { readonly orderId: string; readonly shop: ShopOrder },
    cancellation: string,
): OrderAlert {
    return {
        kind: AlertKind.OrderCancelled,
        subject: {
            event: cancellation,
            id: orderId,
            type: SubjectType.Order,
        },
        values: { order: shop },
    };
}

export interface SentAlert {
    readonly kind: OrderAlertKind;
    readonly transaction: WorkflowTransaction;
}

export async function takeAlertsBack(
    scope: MedusaContainer,
    sent: readonly SentAlert[],
): Promise<void> {
    for (const { transaction } of sent.toReversed()) {
        await raiseAlertAlone(scope).cancel({ transaction });
    }
}

interface StepOfAlerts {
    readonly context: Context;
    readonly idempotencyKey: string;
}

export async function sendAlerts(
    scope: MedusaContainer,
    alerts: readonly OrderAlert[],
    step?: StepOfAlerts,
): Promise<SentAlert[]> {
    const sent: SentAlert[] = [];
    try {
        for (const alert of alerts) {
            const { transaction } = await raiseAlertAlone(scope).run({
                ...(step && {
                    context: {
                        ...step.context,
                        parentStepIdempotencyKey: step.idempotencyKey,
                        preventReleaseEvents: true,
                        transactionId: [
                            step.idempotencyKey,
                            alert.kind,
                            alert.subject.id,
                        ].join(':'),
                    },
                }),
                input: alert,
            });
            sent.push({ kind: alert.kind, transaction });
        }
    } catch (error) {
        await takeAlertsBack(scope, sent);
        throw error;
    }
    return sent;
}

export const raiseOrderAlerts = createStep(
    'raise-order-alerts',
    async (alerts: readonly OrderAlert[], { container }) => {
        const sent = await sendAlerts(container, alerts);
        return new StepResponse(
            sent.map(({ kind }) => kind),
            sent,
        );
    },
    async (sent, { container }) => {
        await takeAlertsBack(container, sent ?? []);
    },
);
