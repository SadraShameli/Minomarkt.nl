import type {
    MedusaContainer,
    WorkflowTransaction,
} from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { AlertValues } from '@minomarkt/emails/lib/alerts';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { raiseAlert } from '../messages/raise-alert.ts';

type OrderAlertKind =
    | typeof AlertKind.Chargeback
    | typeof AlertKind.OrderNew
    | typeof AlertKind.PaymentSentBack
    | typeof AlertKind.PointsFailed
    | typeof AlertKind.PointsNegative
    | typeof AlertKind.PointsShort
    | typeof AlertKind.PointsSkipped
    | typeof AlertKind.RefundFailed
    | typeof AlertKind.WelcomeTwice;

interface AlertSubject {
    readonly type: 'customer' | 'order';
    readonly id: string;
}

interface AlertOf<Kind extends OrderAlertKind> {
    readonly kind: Kind;
    readonly subject: AlertSubject;
    readonly values: AlertValues<Kind>;
}

export type OrderAlert = {
    [Kind in OrderAlertKind]: AlertOf<Kind>;
}[OrderAlertKind];

export interface SentAlert {
    readonly kind: OrderAlertKind;
    readonly transaction: WorkflowTransaction;
}

function alertWorkflow(kind: OrderAlertKind) {
    return createWorkflow(
        `raise-${kind.replaceAll('_', '-')}`,
        (alert: WorkflowData<OrderAlert>) => {
            const subject = transform(
                { alert },
                (given) => given.alert.subject,
            );
            const values = transform({ alert }, (given) => given.alert.values);
            raiseAlert(kind, subject, values);
            return new WorkflowResponse(subject);
        },
    );
}

const ALERT_WORKFLOWS = {
    [AlertKind.Chargeback]: alertWorkflow(AlertKind.Chargeback),
    [AlertKind.OrderNew]: alertWorkflow(AlertKind.OrderNew),
    [AlertKind.PaymentSentBack]: alertWorkflow(AlertKind.PaymentSentBack),
    [AlertKind.PointsFailed]: alertWorkflow(AlertKind.PointsFailed),
    [AlertKind.PointsNegative]: alertWorkflow(AlertKind.PointsNegative),
    [AlertKind.PointsShort]: alertWorkflow(AlertKind.PointsShort),
    [AlertKind.PointsSkipped]: alertWorkflow(AlertKind.PointsSkipped),
    [AlertKind.RefundFailed]: alertWorkflow(AlertKind.RefundFailed),
    [AlertKind.WelcomeTwice]: alertWorkflow(AlertKind.WelcomeTwice),
} as const satisfies Readonly<Record<OrderAlertKind, unknown>>;

export async function takeAlertsBack(
    scope: MedusaContainer,
    sent: readonly SentAlert[],
): Promise<void> {
    for (const { kind, transaction } of sent.toReversed()) {
        await ALERT_WORKFLOWS[kind](scope).cancel({ transaction });
    }
}

export async function sendAlerts(
    scope: MedusaContainer,
    alerts: readonly OrderAlert[],
): Promise<SentAlert[]> {
    const sent: SentAlert[] = [];
    try {
        for (const alert of alerts) {
            const { transaction } = await ALERT_WORKFLOWS[alert.kind](
                scope,
            ).run({ input: alert });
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
