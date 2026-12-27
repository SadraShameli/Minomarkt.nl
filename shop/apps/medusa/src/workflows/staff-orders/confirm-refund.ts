import { randomUUID } from 'node:crypto';

import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { dayText } from '@minomarkt/emails/lib/dutch';
import { amountText } from '@minomarkt/shared/amounts';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { ActionKey, Id } from '@minomarkt/shared/shapes/basics';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import {
    PreviewRefundInput,
    RefundByHandInput,
    RefundOrderInput,
    type RefundPreview,
} from '@minomarkt/shared/shapes/refund';
import {
    OrderState,
    PaymentOutcome,
    RefundSource,
    RefundState,
} from '@minomarkt/shared/values/order';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import { readLastChange } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { RefundRecord } from '../../modules/payments/models/refund-record.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import { askConfirmation } from '../../modules/staff/access/confirm.ts';
import { actorOf, writeLog } from '../../modules/staff/access/log.ts';
import { orRefuse } from '../orders/staff-step.ts';
import { finishBeforeAction } from '../payments/stopped-work.ts';
import { readStateOfNow } from '../place/change-state.ts';
import { readOrderMoney } from '../place/read-order-money.ts';
import { previewRefund } from '../refunds/preview-refund.ts';
import { refundByHand } from '../refunds/refund-by-hand.ts';
import { refundOrder } from '../refunds/refund-order.ts';
import {
    sendPaymentBack,
    sendRefund,
    sendSavedRefunds,
} from '../refunds/send-refund.ts';
import { type Asker, Confirmed, readConfirmed } from './confirmation.ts';
import { findRecord } from './read/find-record.ts';
import { readOrder } from './read/read-order.ts';
import { moneyBackText } from './refund-text.ts';

export const RefundWork = {
    Again: 'again',
    ByHand: 'by_hand',
    Refund: 'refund',
} as const;
export type RefundWork = (typeof RefundWork)[keyof typeof RefundWork];

const { previewKey, reason, stock, target } = RefundOrderInput.shape;
const { amountCents, day, triesAgain } = RefundByHandInput.shape;

const Refund = z.strictObject({
    previewKey,
    reason,
    stock,
    target,
    work: z.literal(RefundWork.Refund),
});

const ByHand = z.strictObject({
    amountCents,
    day,
    reason,
    triesAgain: triesAgain.default(null),
    work: z.literal(RefundWork.ByHand),
});

const Again = z.strictObject({
    refundId: Id,
    work: z.literal(RefundWork.Again),
});

const asked = { key: ActionKey, orderId: Id };

const StoredRefund = z.discriminatedUnion('work', [
    Refund.extend(asked),
    ByHand.extend(asked),
    Again.extend(asked),
]);
type StoredRefund = z.infer<typeof StoredRefund>;

export const PreviewBody = PreviewRefundInput.pick({ target: true }).strict();
export type PreviewBody = z.infer<typeof PreviewBody>;

export const RefundBody = z.union([
    Confirmed,
    z.discriminatedUnion('work', [Refund, ByHand, Again]),
]);
export type RefundBody = z.infer<typeof RefundBody>;

type RefundRow = InferTypeOf<typeof RefundRecord>;

export const AgainWay = {
    Finish: 'finish',
    New: 'new',
    SendBack: 'send_back',
} as const;
export type AgainWay = (typeof AgainWay)[keyof typeof AgainWay];

const NOT_ANSWERED: readonly RefundState[] = [
    RefundState.Requested,
    RefundState.Waiting,
];

export function wayToTryAgain(
    refund: Pick<RefundRow, 'id' | 'state'>,
    others: readonly Pick<RefundRow, 'retry_of' | 'state'>[],
    state: OrderState,
    isOfReturnedPayment: boolean,
): AgainWay | null {
    if (NOT_ANSWERED.includes(refund.state)) {
        return AgainWay.Finish;
    }
    const isTried = others.some(
        ({ retry_of, state: other }) =>
            retry_of === refund.id && other !== RefundState.Failed,
    );
    if (refund.state !== RefundState.Failed || isTried) {
        return null;
    }
    if (isOfReturnedPayment) {
        return AgainWay.SendBack;
    }
    return state === OrderState.CancelRequested ? null : AgainWay.New;
}

export async function refuseNow(
    scope: MedusaContainer,
    orderId: string,
    code:
        | typeof ProblemCode.ChangedMeanwhile
        | typeof ProblemCode.NotPossibleNow,
): Promise<never> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const last = await readLastChange(orders, orderId);
    return throwProblem(
        code,
        await readStateOfNow(scope, last?.to_state ?? null, last),
    );
}

export function requireStockAnswers(
    { stockQuestions }: Pick<RefundPreview, 'stockQuestions'>,
    answers: z.infer<typeof Refund>['stock'],
): void {
    const isAnswered = stockQuestions.every(({ choiceId, lineId }) =>
        answers.some(
            (answer) =>
                answer.lineId === lineId && answer.choiceId === choiceId,
        ),
    );
    if (!isAnswered) {
        throwProblem(ProblemCode.DetailsMissing, {
            fields: [{ fault: DetailFault.Required, field: 'stock' }],
        });
    }
}

async function readTryAgain(
    scope: MedusaContainer,
    orderId: string,
    refundId: string,
) {
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const [{ state }, refunds] = await Promise.all([
        findRecord(scope, orderId),
        payments.listRefundRecords({ order_id: orderId }),
    ]);
    const refund = refunds.find(({ id }) => id === refundId);
    if (!refund) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const [payment] =
        refund.mollie_payment_id === null
            ? []
            : await payments.listMolliePayments(
                  { id: refund.mollie_payment_id },
                  { take: 1 },
              );
    const way = wayToTryAgain(
        refund,
        refunds,
        state,
        payment?.outcome === PaymentOutcome.PaidBack,
    );
    return way === null
        ? refuseNow(scope, orderId, ProblemCode.NotPossibleNow)
        : { refund, way };
}

async function linesOf(
    scope: MedusaContainer,
    work: StoredRefund,
): Promise<string[]> {
    const { orderId } = work;
    switch (work.work) {
        case RefundWork.Refund: {
            const preview = await previewRefund(scope, {
                orderId,
                target: work.target,
            });
            if (preview.key !== work.previewKey) {
                return refuseNow(scope, orderId, ProblemCode.ChangedMeanwhile);
            }
            requireStockAnswers(preview, work.stock);
            return [
                `Terug naar de klant: ${moneyBackText(preview.payments)}.`,
                ...(preview.cancelsOrder
                    ? ['Dit annuleert de bestelling.']
                    : []),
                'Je kunt dit niet terugdraaien.',
            ];
        }
        case RefundWork.ByHand: {
            const { leftToRefundCents } = await readOrderMoney(scope, orderId);
            if (work.amountCents > leftToRefundCents) {
                return throwProblem(ProblemCode.RefundTooMuch, {
                    maximumCents: leftToRefundCents,
                });
            }
            return [
                `Vastleggen dat je op ${dayText(work.day)} ${amountText(work.amountCents)} hebt teruggegeven.`,
                'Er gaat geen geld via Mollie.',
            ];
        }
        case RefundWork.Again: {
            const { refund, way } = await readTryAgain(
                scope,
                orderId,
                work.refundId,
            );
            return [
                `De terugbetaling van ${amountText(refund.amount_cents)} opnieuw proberen.`,
                ...(way === AgainWay.Finish
                    ? [
                          'We vragen Mollie eerst of deze terugbetaling al bestaat, dus de klant krijgt het geld nooit twee keer.',
                      ]
                    : []),
            ];
        }
    }
}

async function tryAgain(
    scope: MedusaContainer,
    { channel, person }: Asker,
    { key, orderId, refundId }: Extract<StoredRefund, { work: 'again' }>,
): Promise<void> {
    const actor = actorOf(person);
    await orRefuse(
        scope,
        {
            action: StaffAction.OrderRefund,
            actor,
            channel,
            subject: orderId,
        },
        async () => {
            const { refund, way } = await readTryAgain(
                scope,
                orderId,
                refundId,
            );
            const sendAgain = {
                [AgainWay.Finish]: () => sendSavedRefunds(scope, [refundId]),
                [AgainWay.New]: () =>
                    sendRefund(scope, {
                        amountCents: refund.amount_cents,
                        orderId,
                        person: { id: person.id, name: person.name },
                        reason: refund.reason ?? '',
                        retryOf: refundId,
                        source: RefundSource.Staff,
                    }),
                [AgainWay.SendBack]: () =>
                    sendPaymentBack(scope, {
                        orderId,
                        paymentId: refund.mollie_payment_id ?? '',
                    }),
            }[way];
            const [sent] = await sendAgain();
            await writeLog(scope, {
                action: StaffAction.OrderRefund,
                channel,
                details: {
                    amountCents: refund.amount_cents,
                    refundId: sent?.refundId ?? refundId,
                    way: refund.way,
                },
                key,
                person: actor,
                result: ActionResult.Done,
                subject: orderId,
            });
        },
    );
}

async function carryOut(
    scope: MedusaContainer,
    asker: Asker,
    stored: StoredRefund,
): Promise<void> {
    const act = { actor: actorOf(asker.person), channel: asker.channel };
    switch (stored.work) {
        case RefundWork.Refund: {
            const { work: _work, ...refund } = stored;
            await refundOrder(scope, { ...act, ...refund });
            return;
        }
        case RefundWork.ByHand: {
            const { work: _work, ...given } = stored;
            await refundByHand(scope, { ...act, ...given });
            return;
        }
        case RefundWork.Again:
            await tryAgain(scope, asker, stored);
    }
}

export async function startPreview(
    scope: MedusaContainer,
    { channel, person }: Asker,
    orderId: string,
    { target: wanted }: PreviewBody,
): Promise<RefundPreview> {
    return orRefuse(
        scope,
        {
            action: StaffAction.OrderRefund,
            actor: actorOf(person),
            channel,
            subject: orderId,
        },
        async () => {
            await findRecord(scope, orderId);
            await finishBeforeAction(scope, orderId);
            return previewRefund(scope, { orderId, target: wanted });
        },
    );
}

export async function startRefunding(
    scope: MedusaContainer,
    asker: Asker,
    orderId: string,
    body: RefundBody,
): Promise<OrderForStaff> {
    if ('confirmation' in body) {
        const stored = await readConfirmed(
            scope,
            asker,
            StaffAction.OrderRefund,
            body,
            StoredRefund,
        );
        if (stored.orderId !== orderId) {
            throwProblem(ProblemCode.NotFound, {});
        }
        await carryOut(scope, asker, stored);
        return readOrder(scope, orderId);
    }
    const work: StoredRefund = { ...body, key: randomUUID(), orderId };
    const lines = await orRefuse(
        scope,
        {
            action: StaffAction.OrderRefund,
            actor: actorOf(asker.person),
            channel: asker.channel,
            subject: orderId,
        },
        async () => {
            await findRecord(scope, orderId);
            await finishBeforeAction(scope, orderId);
            return linesOf(scope, work);
        },
    );
    return askConfirmation(
        scope,
        asker.person,
        StaffAction.OrderRefund,
        work,
        lines,
        { subject: orderId },
    );
}

export async function pointToRefundButton(
    scope: MedusaContainer,
    { person }: Asker,
    paymentId: string,
): Promise<never> {
    return askConfirmation(
        scope,
        person,
        StaffAction.OrderRefund,
        { paymentId },
        [
            'Hier is nog niets terugbetaald.',
            'Gebruik op de bestelling de knop ‘Terugbetalen…’.',
        ],
        { subject: `medusa:${paymentId}` },
    );
}
