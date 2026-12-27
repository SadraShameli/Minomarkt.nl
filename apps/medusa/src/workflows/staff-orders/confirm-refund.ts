import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { amountText } from '@minomarkt/shared/amounts';
import { dayText } from '@minomarkt/shared/format';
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
import { OPEN_REFUNDS } from '@minomarkt/shared/values/order-steps';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { RefundRecord } from '~/modules/payments/models/refund-record';
import type { PaymentsService } from '~/modules/payments/service';
import { askConfirmation } from '~/modules/staff/access/confirm';
import { actorOf, writeLog } from '~/modules/staff/access/log';
import { finishStoppedChange } from '~/workflows/orders/settle-difference';
import { orRefuse } from '~/workflows/orders/staff-step';
import { returnPayment } from '~/workflows/payments/return-payment';
import { refuseOrder } from '~/workflows/place/change-state';
import { readOrderMoney } from '~/workflows/place/read-order-money';
import { previewRefund } from '~/workflows/refunds/preview-refund';
import { refundByHand } from '~/workflows/refunds/refund-by-hand';
import { refundOrder } from '~/workflows/refunds/refund-order';
import { sendRefund, sendSavedRefunds } from '~/workflows/refunds/send-refund';

import { moneyBackText } from './change-text';
import { type Asker, askThenDo, Confirmed } from './confirmation';
import { findRecord } from './read/find-record';
import { readOrder } from './read/read-order';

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

export function wayToTryAgain(
    refund: Pick<RefundRow, 'id' | 'state'>,
    others: readonly Pick<RefundRow, 'retry_of' | 'state'>[],
    state: OrderState,
    isOfReturnedPayment: boolean,
): AgainWay | null {
    if (OPEN_REFUNDS.includes(refund.state)) {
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
    const isOfReturnedPayment = payment?.outcome === PaymentOutcome.PaidBack;
    const way = wayToTryAgain(refund, refunds, state, isOfReturnedPayment);
    return way === null
        ? refuseOrder(scope, orderId)
        : { isOfReturnedPayment, refund, way };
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
                return refuseOrder(
                    scope,
                    orderId,
                    ProblemCode.ChangedMeanwhile,
                );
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
            const { isOfReturnedPayment, refund, way } = await readTryAgain(
                scope,
                orderId,
                refundId,
            );
            const sendBack = () =>
                returnPayment(scope, {
                    orderId,
                    paymentId: refund.mollie_payment_id ?? '',
                });
            const sendAgain = {
                [AgainWay.Finish]: () =>
                    isOfReturnedPayment
                        ? sendBack()
                        : sendSavedRefunds(scope, [refundId]),
                [AgainWay.New]: () =>
                    sendRefund(scope, {
                        amountCents: refund.amount_cents,
                        orderId,
                        person: { id: person.id, name: person.name },
                        reason: refund.reason ?? '',
                        retryOf: refundId,
                        source: RefundSource.Staff,
                    }),
                [AgainWay.SendBack]: sendBack,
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
        case RefundWork.Again: {
            await tryAgain(scope, asker, stored);
        }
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
            await finishStoppedChange(scope, orderId);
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
    await askThenDo(scope, asker, body, {
        action: StaffAction.OrderRefund,
        ask: async (wanted) => {
            const work: StoredRefund = {
                ...wanted,
                key: crypto.randomUUID(),
                orderId,
            };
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
                    await finishStoppedChange(scope, orderId);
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
        },
        carryOut: (stored) => carryOut(scope, asker, stored),
        isSame: (stored) => stored.orderId === orderId,
        stored: StoredRefund,
    });
    return readOrder(scope, orderId);
}
