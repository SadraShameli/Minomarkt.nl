import type {
    CreateOrderTransactionDTO,
    MedusaContainer,
    WorkflowTransaction,
} from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
    TransactionState,
} from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    addOrderTransactionStep,
    emitEventStep,
    refundPaymentWorkflow,
} from '@medusajs/medusa/core-flows';
import { roundToCents, toEuros } from '@minomarkt/money';
import { captureError } from '@minomarkt/observability/logger';
import { addMinutes } from '@minomarkt/shared/dates';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    OrderState,
    RefundPurpose,
    RefundState,
} from '@minomarkt/shared/values/order';
import { OPEN_REFUNDS } from '@minomarkt/shared/values/order-steps';
import { z } from 'zod';

import { mapTogether } from '~/lib/do-each';
import { readProblem, throwProblem } from '~/lib/problem';
import { MollieResult, refundPayment } from '~/modules/mollie/client';
import { SessionData } from '~/modules/mollie/schemas';
import type { OrderRow } from '~/modules/orders/history';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { SubjectType } from '~/workflows/messages/person-message';
import { type OrderAlert, raiseOrderAlerts } from '~/workflows/orders/alerts';
import { withMoneyFirst } from '~/workflows/orders/whole-order';
import { readOrderRecord } from '~/workflows/place/change-state';
import { readOrderMoney } from '~/workflows/place/read-order-money';

import { bookRefund } from './book-refund';
import { readRefundRecord, type RefundRow } from './refund-shares';
import {
    type PaymentToReturn,
    type RefundToSave,
    saveRefundRecords,
    saveReturnRecord,
} from './save-refund-records';

const ALL_DONE: string = TransactionState.DONE;

const EQUAL_REFUND_WAITS_MINUTES = 60;
const REFUSED = 'Mollie heeft de terugbetaling geweigerd.';
const FAILED_LATER = 'Mollie heeft de terugbetaling later afgekeurd.';

export const RefundAnswer = {
    Accepted: 'accepted',
    Waiting: 'waiting',
    Refused: 'refused',
    NoAnswer: 'no_answer',
} as const;

export type RefundAnswer = (typeof RefundAnswer)[keyof typeof RefundAnswer];

const RefundRoute = {
    Medusa: 'medusa',
    Mollie: 'mollie',
    Till: 'till',
} as const;

export type RefundRoute = (typeof RefundRoute)[keyof typeof RefundRoute];

export interface SentRefund {
    readonly refundId: string;
    readonly answer: RefundAnswer;
}

interface RefundToSend {
    readonly refundId: string;
    readonly orderId: string;
    readonly route: RefundRoute;
}

export interface MedusaRefund {
    readonly payment_id: string;
    readonly amount: string;
    readonly idempotency_key: string;
}

interface AnswerToSave extends SentRefund {
    readonly orderId: string;
    readonly medusaPaymentId: string | null;
}

const RefundedPayment = z.object({
    data: z.unknown(),
    captures: z.array(z.object({ amount: z.coerce.string() })),
    refunds: z.array(
        z.object({
            id: z.string(),
            amount: z.coerce.string(),
            idempotency_key: z.string().nullish(),
        }),
    ),
});

type RefundedPayment = z.infer<typeof RefundedPayment>;

const KnownRefund = z.object({
    amount: z.coerce.string(),
    id: z.string(),
    payment: z.object({ currency_code: z.string() }),
});
type KnownRefund = z.infer<typeof KnownRefund>;

async function readPayments(scope: MedusaContainer, refund: RefundRow) {
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    if (refund.mollie_payment_id !== null) {
        const [online] = await payments.listMolliePayments(
            { id: refund.mollie_payment_id },
            { take: 1 },
        );
        return {
            isOnline: true,
            medusaId: online?.payment_id ?? null,
            mollieId: online?.mollie_id ?? null,
        };
    }
    const [cash] = await payments.listCashPayments(
        { id: refund.cash_payment_id },
        { take: 1 },
    );
    return {
        isOnline: false,
        medusaId: cash?.payment_id ?? null,
        mollieId: null,
    };
}

export async function readAtMedusa(
    scope: MedusaContainer,
    paymentId: string | null,
): Promise<RefundedPayment | null> {
    if (paymentId === null) {
        return null;
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'payment',
            fields: [
                'data',
                'captures.amount',
                'refunds.amount',
                'refunds.id',
                'refunds.idempotency_key',
            ],
            filters: { id: paymentId },
        });
    return data[0] ? RefundedPayment.parse(data[0]) : null;
}

export async function readRefundAtMedusa(
    scope: MedusaContainer,
    refundId: string,
): Promise<KnownRefund | null> {
    const { key } = await readRefundRecord(scope, refundId);
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'refund',
            fields: ['amount', 'id', 'payment.currency_code'],
            filters: { idempotency_key: key },
        });
    return data[0] ? KnownRefund.parse(data[0]) : null;
}

export function leftAtMedusa(
    { captures, refunds }: RefundedPayment,
    keysOnTheWay: ReadonlySet<string>,
): number {
    const captured = captures.reduce(
        (sum, { amount }) => sum + roundToCents(amount),
        0,
    );
    return refunds
        .filter(({ idempotency_key: key }) => !key || !keysOnTheWay.has(key))
        .reduce((left, { amount }) => left - roundToCents(amount), captured);
}

export function canGoThroughMedusa(
    atMedusa: RefundedPayment,
    { amount_cents: amountCents, key }: Pick<RefundRow, 'amount_cents' | 'key'>,
    ours: number,
    keysOnTheWay: ReadonlySet<string>,
): boolean {
    return (
        ours <= leftAtMedusa(atMedusa, keysOnTheWay) &&
        amountCents <= leftAtMedusa(atMedusa, new Set([key]))
    );
}

async function chooseRoute(
    scope: MedusaContainer,
    refund: RefundRow,
): Promise<RefundRoute> {
    const { isOnline, medusaId } = await readPayments(scope, refund);
    const straight = isOnline ? RefundRoute.Mollie : RefundRoute.Till;
    const orderId = refund.order_id;
    const [record, atMedusa, money, refunds] = await Promise.all([
        readOrderRecord(scope, orderId),
        readAtMedusa(scope, medusaId),
        readOrderMoney(scope, orderId),
        scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listRefundRecords({ order_id: orderId, state: [...OPEN_REFUNDS] }),
    ]);
    const payment = money.paymentsNewestFirst.find(
        ({ paymentId }) =>
            paymentId === (refund.mollie_payment_id ?? refund.cash_payment_id),
    );
    if (!atMedusa || !payment || record.state === OrderState.Cancelled) {
        return straight;
    }
    const ours =
        payment.paidCents - payment.refundedCents - payment.chargedBackCents;
    const keys = new Set(refunds.map(({ key }) => key));
    return canGoThroughMedusa(atMedusa, refund, ours, keys)
        ? RefundRoute.Medusa
        : straight;
}

export function awaitsDifference(
    refund: RefundRow,
    others: readonly RefundRow[],
): boolean {
    return (
        refund.purpose === RefundPurpose.Order &&
        others.some(
            (other) =>
                other.order_id === refund.order_id &&
                other.purpose === RefundPurpose.Difference &&
                OPEN_REFUNDS.includes(other.state),
        )
    );
}

export function equalRefundWaitsUntil(
    refund: Pick<RefundRow, 'amount_cents' | 'id' | 'mollie_payment_id'>,
    others: readonly RefundRow[],
    now: Date,
): Date | null {
    const ends = others
        .filter(
            (other) =>
                other.id !== refund.id &&
                refund.mollie_payment_id !== null &&
                other.mollie_payment_id === refund.mollie_payment_id &&
                other.amount_cents === refund.amount_cents,
        )
        .flatMap(({ accepted_at: at }) =>
            at === null
                ? []
                : [addMinutes(new Date(at), EQUAL_REFUND_WAITS_MINUTES)],
        )
        .filter((end) => end > now)
        .toSorted((first, second) => second.getTime() - first.getTime());
    return ends[0] ?? null;
}

const prepareRefund = createStep(
    'prepare-refund',
    async ({ refundId, route }: RefundToSend, { container }) => {
        const refund = await readRefundRecord(container, refundId);
        const { medusaId, mollieId } = await readPayments(container, refund);
        if (route === RefundRoute.Mollie && mollieId === null) {
            throw new Error(`Refund ${refundId} has no payment at Mollie.`);
        }
        const isOpen = OPEN_REFUNDS.includes(refund.state);
        const atMedusa: MedusaRefund | null =
            isOpen && route === RefundRoute.Medusa && medusaId !== null
                ? {
                      payment_id: medusaId,
                      amount: toEuros(refund.amount_cents),
                      idempotency_key: refund.key,
                  }
                : null;
        const resume =
            atMedusa !== null &&
            (await readAtMedusa(container, atMedusa.payment_id))?.refunds.some(
                (row) => row.idempotency_key === atMedusa.idempotency_key,
            )
                ? atMedusa
                : null;
        return new StepResponse({
            atMedusa: resume === null ? atMedusa : null,
            resume,
            isStraight:
                isOpen && (resume !== null || route !== RefundRoute.Medusa),
            key: refund.key,
            amountCents: refund.amount_cents,
            mollieId: route === RefundRoute.Mollie ? mollieId : null,
        });
    },
);

const refundStraight = createStep(
    { name: 'refund-straight-at-mollie', maxRetries: 0 },
    async (
        {
            amountCents,
            key,
            mollieId,
            resume,
        }: {
            amountCents: number;
            key: string;
            mollieId: string | null;
            resume: MedusaRefund | null;
        },
        { container },
    ) => {
        if (resume !== null) {
            await container.resolve(Modules.PAYMENT).refundPayment(resume);
            return new StepResponse(null);
        }
        if (mollieId === null) {
            return new StepResponse(null);
        }
        const answer = await refundPayment({
            paymentId: mollieId,
            key,
            amountCents,
        });
        switch (answer.result) {
            case MollieResult.Done: {
                return new StepResponse(answer.value.id);
            }
            case MollieResult.Waiting: {
                return throwProblem(ProblemCode.RefundWaiting, {});
            }
            case MollieResult.Refused: {
                container
                    .resolve(ContainerRegistrationKeys.LOGGER)
                    .warn(`Refund ${key} at Mollie: ${answer.detail}`);
                return throwProblem(ProblemCode.RefundRefused, {});
            }
            case MollieResult.NoAnswer: {
                return throwProblem(ProblemCode.PaymentUnanswered, {});
            }
        }
    },
);

const readRefundTransaction = createStep(
    'read-refund-transaction',
    async (
        { orderId, refundId }: Pick<RefundToSend, 'orderId' | 'refundId'>,
        { container },
    ) => {
        const known = await readRefundAtMedusa(container, refundId);
        const rows: CreateOrderTransactionDTO[] =
            known === null
                ? []
                : [
                      {
                          amount: toEuros(-roundToCents(known.amount)),
                          currency_code: known.payment.currency_code,
                          order_id: orderId,
                          reference: 'refund',
                          reference_id: known.id,
                      },
                  ];
        return new StepResponse(rows);
    },
);

export function writeRefundTransaction(
    refund: Pick<RefundToSend, 'orderId' | 'refundId'>,
): void {
    addOrderTransactionStep(readRefundTransaction(refund));
}

const sendOne = createWorkflow(
    'send-one-refund',
    (input: WorkflowData<RefundToSend>) => {
        const mollieRefundId = withMoneyFirst(input.orderId, () => {
            const refund = prepareRefund(input);
            when(
                'refund-through-medusa',
                { refund },
                (given) => given.refund.atMedusa !== null,
            ).then(() => {
                refundPaymentWorkflow.runAsStep({
                    input: transform({ refund }, (given) => {
                        const { atMedusa } = given.refund;
                        if (atMedusa === null) {
                            throw new Error('Medusa does not know this.');
                        }
                        return atMedusa;
                    }),
                });
            });
            return when(
                'refund-straight',
                { refund },
                (given) => given.refund.isStraight,
            ).then(() => {
                const sent = refundStraight(refund);
                bookRefund.runAsStep({
                    input: transform({ input, sent }, (given) => ({
                        refundId: given.input.refundId,
                    })),
                });
                writeRefundTransaction({
                    orderId: input.orderId,
                    refundId: input.refundId,
                });
                return sent;
            });
        });
        return new WorkflowResponse(
            transform({ mollieRefundId }, (given) => ({
                mollieRefundId: given.mollieRefundId ?? null,
            })),
        );
    },
);

export function refundFailedAlert(
    record: OrderRow,
    refund: RefundRow,
    reason: string,
    event = refund.id,
): OrderAlert {
    return {
        kind: AlertKind.RefundFailed,
        subject: { type: SubjectType.Order, id: refund.order_id, event },
        values: {
            orderId: refund.order_id,
            number: String(record.visible_number),
            amountCents: refund.amount_cents,
            reason,
            cancelRequested: record.state === OrderState.CancelRequested,
        },
    };
}

export function reasonOfFailure({
    accepted_at: acceptedAt,
}: Pick<RefundRow, 'accepted_at'>): string {
    return acceptedAt === null ? REFUSED : FAILED_LATER;
}

const planRefusalAlert = createStep(
    'plan-refusal-alert',
    async ({ answer, orderId, refundId }: AnswerToSave, { container }) => {
        const refund = await readRefundRecord(container, refundId);
        if (
            answer !== RefundAnswer.Refused ||
            !OPEN_REFUNDS.includes(refund.state)
        ) {
            return new StepResponse<OrderAlert[]>([]);
        }
        const record = await readOrderRecord(container, orderId);
        return new StepResponse<OrderAlert[]>([
            refundFailedAlert(record, refund, reasonOfFailure(refund)),
        ]);
    },
);

const saveAnswer = createStep(
    'save-refund-answer',
    async (
        {
            answer,
            medusaPaymentId,
            mollieRefundId,
            refundId,
        }: AnswerToSave & { mollieRefundId: string | null },
        { container },
    ) => {
        const payments = container.resolve<PaymentsService>(PAYMENTS_MODULE);
        const refund = await readRefundRecord(container, refundId);
        if (!OPEN_REFUNDS.includes(refund.state)) {
            return new StepResponse<null, RefundRow | null>(null, null);
        }
        const now = new Date();
        const save = (changes: Partial<RefundRow>) =>
            payments.updateRefundRecords({
                id: refundId,
                tried_at: now,
                ...changes,
            });
        switch (answer) {
            case RefundAnswer.Accepted: {
                const isCash = refund.cash_payment_id !== null;
                const atMedusa = await readAtMedusa(container, medusaPaymentId);
                const sent = SessionData.safeParse(atMedusa?.data ?? {});
                await save({
                    state: isCash ? RefundState.Done : RefundState.AtMollie,
                    accepted_at: now,
                    done_at: isCash ? now : null,
                    refund_id:
                        atMedusa?.refunds.find(
                            (row) => row.idempotency_key === refund.key,
                        )?.id ?? null,
                    mollie_refund_id:
                        mollieRefundId ??
                        (sent.success
                            ? (sent.data.refunds[refund.key] ?? null)
                            : null),
                });
                break;
            }
            case RefundAnswer.Waiting: {
                await save({ state: RefundState.Waiting });
                break;
            }
            case RefundAnswer.NoAnswer: {
                await save({});
                break;
            }
            case RefundAnswer.Refused: {
                await save({ state: RefundState.Failed, failed_at: now });
                break;
            }
        }
        return new StepResponse<null, RefundRow | null>(null, refund);
    },
    async (before, { container }) => {
        if (before) {
            await container
                .resolve<PaymentsService>(PAYMENTS_MODULE)
                .updateRefundRecords({
                    id: before.id,
                    state: before.state,
                    tried_at:
                        before.tried_at === null
                            ? null
                            : new Date(before.tried_at),
                    accepted_at: null,
                    done_at: null,
                    failed_at: null,
                    refund_id: null,
                    mollie_refund_id: null,
                });
        }
    },
);

const keepAnswer = createWorkflow(
    'keep-refund-answer',
    (input: WorkflowData<AnswerToSave & { mollieRefundId: string | null }>) => {
        withMoneyFirst(input.orderId, () => {
            raiseOrderAlerts(planRefusalAlert(input));
            saveAnswer(input);
            when(
                'refund-is-refused',
                { input },
                (given) => given.input.answer === RefundAnswer.Refused,
            ).then(() => {
                bookRefund.runAsStep({
                    input: { refundId: input.refundId },
                });
            });
            emitEventStep({
                eventName: ShopEvent.RefundChanged,
                data: { orderId: input.orderId, refundId: input.refundId },
            });
        });
        return new WorkflowResponse(input.refundId);
    },
);

const saveRefunds = createWorkflow(
    'save-refunds',
    (input: WorkflowData<RefundToSave>) =>
        new WorkflowResponse(
            withMoneyFirst(input.orderId, () => saveRefundRecords(input)),
        ),
);

const saveReturn = createWorkflow(
    'save-return',
    (input: WorkflowData<PaymentToReturn>) =>
        new WorkflowResponse(
            withMoneyFirst(input.orderId, () => saveReturnRecord(input)),
        ),
);

export function answerOf(error: unknown): RefundAnswer {
    const code = readProblem(error)?.code;
    if (code === ProblemCode.RefundWaiting) {
        return RefundAnswer.Waiting;
    }
    return code === ProblemCode.RefundRefused
        ? RefundAnswer.Refused
        : RefundAnswer.NoAnswer;
}

function faultOf({
    errors,
    transaction,
}: {
    readonly errors: readonly { readonly error: unknown }[];
    readonly transaction: WorkflowTransaction;
}): unknown {
    return transaction.getState() === ALL_DONE
        ? null
        : (errors[0]?.error ?? new Error('The workflow gave no error.'));
}

function reportUnknown(error: unknown): void {
    if (readProblem(error) === null) {
        captureError(new Error('A refund stopped halfway', { cause: error }));
    }
}

async function sendRecord(
    scope: MedusaContainer,
    refund: RefundRow,
    route: RefundRoute,
): Promise<SentRefund> {
    const { id: refundId, order_id: orderId } = refund;
    if (!OPEN_REFUNDS.includes(refund.state)) {
        return {
            refundId,
            answer:
                refund.state === RefundState.Failed
                    ? RefundAnswer.Refused
                    : RefundAnswer.Accepted,
        };
    }
    const [{ medusaId }, others] = await Promise.all([
        readPayments(scope, refund),
        scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listRefundRecords({ order_id: orderId }),
    ]);
    if (route === RefundRoute.Medusa && awaitsDifference(refund, others)) {
        return { refundId, answer: RefundAnswer.Waiting };
    }
    let answer: RefundAnswer = RefundAnswer.Waiting;
    let mollieRefundId: string | null = null;
    if (equalRefundWaitsUntil(refund, others, new Date()) === null) {
        const sent = await sendOne(scope).run({
            input: { refundId, orderId, route },
            throwOnError: false,
        });
        const fault = faultOf(sent);
        if (fault === null) {
            answer = RefundAnswer.Accepted;
            mollieRefundId = sent.result.mollieRefundId;
        } else {
            answer = answerOf(fault);
            reportUnknown(fault);
        }
    }
    const kept = await keepAnswer(scope).run({
        input: {
            refundId,
            orderId,
            answer,
            medusaPaymentId: route === RefundRoute.Medusa ? medusaId : null,
            mollieRefundId,
        },
        throwOnError: false,
    });
    const fault = faultOf(kept);
    if (fault !== null) {
        reportUnknown(fault);
        return { refundId, answer: RefundAnswer.NoAnswer };
    }
    return { refundId, answer };
}

export async function sendSavedRefunds(
    scope: MedusaContainer,
    refundIds: readonly string[],
): Promise<SentRefund[]> {
    const refunds = await mapTogether(refundIds, async (refundId) => {
        const refund = await readRefundRecord(scope, refundId);
        return { refund, route: await chooseRoute(scope, refund) };
    });
    const sent: SentRefund[] = [];
    for (const { refund, route } of refunds) {
        sent.push(await sendRecord(scope, refund, route));
    }
    return sent;
}

export async function sendRefund(
    scope: MedusaContainer,
    input: RefundToSave,
): Promise<SentRefund[]> {
    const { result } = await saveRefunds(scope).run({ input });
    return sendSavedRefunds(scope, result);
}

export async function sendPaymentBack(
    scope: MedusaContainer,
    input: PaymentToReturn,
): Promise<SentRefund[]> {
    const { result } = await saveReturn(scope).run({ input });
    return sendSavedRefunds(scope, [result]);
}
