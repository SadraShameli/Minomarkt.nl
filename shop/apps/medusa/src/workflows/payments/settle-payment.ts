import type { MedusaContainer } from '@medusajs/framework/types';
import { PaymentActions } from '@medusajs/framework/utils';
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
    emitEventStep,
    processPaymentWorkflow,
} from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { SettlePaymentInput } from '@minomarkt/shared/shapes/order';
import { AlertKind, MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    AmountRowKind,
    OrderState,
    PaymentOutcome,
    PaymentState,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';

import { throwProblem } from '../../lib/problem.ts';
import { MollieResult, readPayment } from '../../modules/mollie/client.ts';
import type { PaymentAtMollie } from '../../modules/mollie/schemas.ts';
import { readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import { PointsCause } from '../../modules/points/service.ts';
import { SubjectType } from '../messages/person-message.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { type OrderAlert, raiseOrderAlerts } from '../orders/alerts.ts';
import { readMessageOrder } from '../orders/order-messages.ts';
import { settleOrderPoints } from '../orders/order-points.ts';
import { readOrderPoints } from '../orders/read-order-points.ts';
import { withWholeOrder } from '../orders/whole-order.ts';
import { receiveOrder } from '../place/finish-order.ts';
import { readOrderMoney } from '../place/read-order-money.ts';
import { readLines } from '../place/save-line-amounts.ts';
import { rowsToSellAgain } from '../place/sell-again.ts';
import {
    type NewAmountRows,
    readLedger,
    writeAmountRows,
} from '../place/write-amount-rows.ts';
import {
    type AttemptRow,
    closeOneAttempt,
    isOpenAttempt,
    mayStillBePaid,
    readAttempts,
    saveAnswerOfMollie,
} from './attempts.ts';
import { closeCashPayment, isOpenCash } from './cash-payment.ts';
import {
    BOOKED_DECISIONS,
    decidePayment,
    PaymentDecision,
} from './decide-payment.ts';
import {
    attemptOnSession,
    type AttemptOnSession,
    canTakePayment,
    readCollections,
} from './medusa-payments.ts';
import { returnPayment } from './return-payment.ts';
import { takeAgain } from './take-again.ts';
import { isUnpaid } from './unpaid-order.ts';

const BY_THE_SYSTEM = {
    actor: { kind: ActorKind.System },
    channel: Channel.System,
} as const;

interface SettlePlan {
    readonly amountCents: number;
    readonly decision: PaymentDecision;
    readonly expectedCents: number;
    readonly currency: string;
    readonly hadCash: boolean;
    readonly isAtMedusa: boolean;
    readonly isBooked: boolean;
    readonly number: string;
    readonly paidAfterHold: boolean;
    readonly rows: readonly NewAmountRows[];
    readonly tellsCustomer: boolean;
}

type AttemptBefore = Pick<
    AttemptRow,
    'id' | 'outcome' | 'payment_id' | 'state'
>;

const OUTCOMES: Partial<Record<PaymentDecision, PaymentOutcome>> = {
    [PaymentDecision.PayBack]: PaymentOutcome.PaidBack,
    [PaymentDecision.Show]: PaymentOutcome.Shown,
    ...Object.fromEntries(
        BOOKED_DECISIONS.map((decision) => [decision, PaymentOutcome.Booked]),
    ),
};

async function readAtMollie(mollieId: string): Promise<PaymentAtMollie> {
    const answer = await readPayment(mollieId);
    switch (answer.result) {
        case MollieResult.Done:
            return answer.value;
        case MollieResult.NotFound:
            return throwProblem(ProblemCode.NotFound, {});
        case MollieResult.NoAnswer:
            return throwProblem(ProblemCode.PaymentUnanswered, {});
    }
}

async function findAttempt(
    scope: MedusaContainer,
    { orderId, paymentId }: SettlePaymentInput,
): Promise<{ attempts: AttemptRow[]; attempt: AttemptRow; mollieId: string }> {
    const attempts = await readAttempts(scope, orderId);
    const attempt = attempts.find(({ id }) => id === paymentId);
    return attempt && attempt.mollie_id !== null
        ? { attempts, attempt, mollieId: attempt.mollie_id }
        : throwProblem(ProblemCode.NotFound, {});
}

async function planRows(
    scope: MedusaContainer,
    decision: PaymentDecision,
    { orderId, paymentId }: SettlePaymentInput,
): Promise<NewAmountRows[]> {
    const ledger = await readLedger(scope, orderId);
    const sale = {
        orderId,
        kind: AmountRowKind.Sale,
        bookedOn: null,
        paidAfterHold: false,
    };
    if (decision === PaymentDecision.SellAgain) {
        return [
            { ...sale, sourceId: paymentId, rows: rowsToSellAgain(ledger) },
        ];
    }
    return decision === PaymentDecision.BookForCancel && ledger.length === 0
        ? [
              {
                  ...sale,
                  sourceId: orderId,
                  rows: await readLines(scope, orderId),
              },
          ]
        : [];
}

const planSettle = createStep(
    { name: 'plan-settle-payment', maxRetries: 0 },
    async (input: SettlePaymentInput, { container }) => {
        const { orderId } = input;
        const { attempt, attempts, mollieId } = await findAttempt(
            container,
            input,
        );
        const payment = await readAtMollie(mollieId);
        const [record, money, ledger, collections] = await Promise.all([
            readRecord(
                container.resolve<OrdersService>(ORDERS_MODULE),
                orderId,
            ),
            readOrderMoney(container, orderId),
            readLedger(container, orderId),
            readCollections(container, orderId),
        ]);
        const decision = decidePayment({
            outcome: attempt.outcome,
            wasReplaced: attempt.state === PaymentState.Replaced,
            attemptCents: attempt.amount_cents,
            payment,
            orderState: record.state,
            hasSale: ledger.length > 0,
            openCents: money.openCents,
            reversedCents: rowsToSellAgain(ledger).reduce(
                (sum, { netCents }) => sum + netCents,
                0,
            ),
        });
        await saveAnswerOfMollie(container, attempt, payment);
        const holdEnded =
            record.hold_until === null || record.hold_until <= new Date();
        const plan: SettlePlan = {
            amountCents: payment.amountCents,
            decision,
            currency: payment.currency,
            expectedCents: Math.max(0, money.openCents),
            hadCash: collections.some(({ payments }) =>
                payments.some(isOpenCash),
            ),
            isAtMedusa: canTakePayment(collections, isOpenCash),
            isBooked: BOOKED_DECISIONS.includes(decision),
            number: String(record.visible_number),
            paidAfterHold: holdEnded,
            rows: await planRows(container, decision, input),
            tellsCustomer:
                record.state === OrderState.WaitingForPayment &&
                !holdEnded &&
                !attempts.some(
                    (other) =>
                        other.id !== attempt.id &&
                        (isOpenAttempt(other) ||
                            other.state === PaymentState.Paid),
                ),
        };
        return new StepResponse(plan);
    },
);

const closeOthers = createStep(
    { name: 'close-other-attempts', maxRetries: 0 },
    async ({ orderId, paymentId }: SettlePaymentInput, { container }) => {
        const others = (await readAttempts(container, orderId)).filter(
            (attempt) => attempt.id !== paymentId && isOpenAttempt(attempt),
        );
        for (const attempt of others) {
            await closeOneAttempt(container, attempt);
        }
        return new StepResponse(others.length);
    },
);

const saveOutcome = createStep(
    'save-payment-outcome',
    async (
        {
            decision,
            input: { orderId, paymentId },
            sessionId,
        }: {
            decision: PaymentDecision;
            input: SettlePaymentInput;
            sessionId: string | null;
        },
        { container },
    ) => {
        const outcome = OUTCOMES[decision];
        if (outcome === undefined) {
            return new StepResponse<null, AttemptBefore | null>(null, null);
        }
        const payments = container.resolve<PaymentsService>(PAYMENTS_MODULE);
        const [attempt] = await payments.listMolliePayments(
            { id: paymentId },
            { take: 1 },
        );
        if (!attempt) {
            return throwProblem(ProblemCode.NotFound, {});
        }
        if (attempt.outcome === outcome) {
            return new StepResponse<null, AttemptBefore | null>(null, null);
        }
        const session = (await readCollections(container, orderId))
            .flatMap(({ payment_sessions: sessions }) => sessions)
            .find(({ id }) => id === sessionId);
        await payments.updateMolliePayments({
            id: paymentId,
            outcome,
            payment_id: session?.payment?.id ?? null,
            state: PaymentState.Paid,
        });
        const { id, outcome: before, payment_id, state } = attempt;
        return new StepResponse<null, AttemptBefore | null>(null, {
            id,
            outcome: before,
            payment_id,
            state,
        });
    },
    async (before, { container }) => {
        if (before) {
            await container
                .resolve<PaymentsService>(PAYMENTS_MODULE)
                .updateMolliePayments(before);
        }
    },
);

export function alertsOfSettle(
    { orderId, paymentId }: SettlePaymentInput,
    plan: Pick<
        SettlePlan,
        | 'amountCents'
        | 'currency'
        | 'decision'
        | 'expectedCents'
        | 'hadCash'
        | 'isBooked'
        | 'number'
    >,
): OrderAlert[] {
    const { amountCents, currency, decision, expectedCents, number } = plan;
    const subject = {
        type: SubjectType.Order,
        id: orderId,
        event: paymentId,
    };
    if (decision === PaymentDecision.Show) {
        return [
            {
                kind: AlertKind.PaymentCheck,
                subject,
                values: {
                    alert: AlertKind.PaymentCheck,
                    orderId,
                    number,
                    expectedCents,
                    received: { amountCents, currency },
                },
            },
        ];
    }
    return plan.isBooked && plan.hadCash
        ? [
              {
                  kind: AlertKind.PaidOnlineAfterAll,
                  subject,
                  values: {
                      alert: AlertKind.PaidOnlineAfterAll,
                      orderId,
                      number,
                      amountCents,
                  },
              },
          ]
        : [];
}

const readPointsOfSale = createStep(
    'read-points-of-sold-again',
    async ({ orderId }: SettlePaymentInput, { container }) =>
        new StepResponse(
            await readOrderPoints(container, orderId, PointsCause.NotPickedUp),
        ),
);

const readAttemptMessage = createStep(
    'read-message-of-attempt',
    async (
        {
            input: { orderId, paymentId },
            kind,
        }: {
            input: SettlePaymentInput;
            kind:
                | typeof MessageKind.OrderOnHold
                | typeof MessageKind.PaymentFailed;
        },
        { container },
    ) => {
        const { customer, payAddress, shop } = await readMessageOrder(
            container,
            orderId,
        );
        const alert: OrderAlert = {
            kind: AlertKind.OrderFailed,
            subject: { type: SubjectType.Order, id: orderId, event: paymentId },
            values: { order: shop },
        };
        return new StepResponse({
            alerts: kind === MessageKind.PaymentFailed ? [alert] : [],
            message: {
                key: `order:${orderId}:${kind}:${paymentId}`,
                kind,
                subject: { type: SubjectType.Order, id: orderId },
                values: { order: customer, payAddress },
            },
        });
    },
);

function takeHoldsOfLatePayment(
    input: WorkflowData<SettlePaymentInput>,
    plan: WorkflowData<SettlePlan>,
): void {
    when(
        'payment-came-after-the-hold',
        { plan },
        (given) =>
            given.plan.decision === PaymentDecision.Receive &&
            given.plan.paidAfterHold,
    ).then(() => {
        const taken = takeAgain({
            orderId: input.orderId,
            holdUntil: null,
            mayGoOver: true,
        });
        raiseOrderAlerts(
            transform({ input, plan, taken }, (given): OrderAlert[] =>
                given.taken.late === null
                    ? []
                    : [
                          {
                              kind: AlertKind.LatePayment,
                              subject: {
                                  type: SubjectType.Order,
                                  id: given.input.orderId,
                                  event: given.input.paymentId,
                              },
                              values: {
                                  orderId: given.input.orderId,
                                  number: given.plan.number,
                                  amountCents: given.plan.amountCents,
                                  late: given.taken.late,
                              },
                          },
                      ],
            ),
        ).config({ name: 'raise-late-payment' });
    });
}

const closeCash = createWorkflow(
    'close-cash-of-order',
    (input: WorkflowData<{ orderId: string }>) => {
        closeCashPayment(input);
        return new WorkflowResponse(input.orderId);
    },
);

const takePayment = createWorkflow(
    'take-payment-at-medusa',
    (input: WorkflowData<AttemptOnSession>) => {
        const session = attemptOnSession.runAsStep({ input });
        processPaymentWorkflow.runAsStep({
            input: transform({ session }, (given) => ({
                action: PaymentActions.SUCCESSFUL,
                data: {
                    session_id: given.session.sessionId,
                    amount: given.session.amount,
                },
            })),
        });
        return new WorkflowResponse(session);
    },
);

function bookAtMedusa(
    input: WorkflowData<SettlePaymentInput>,
    plan: WorkflowData<SettlePlan>,
) {
    when(
        'payment-is-booked',
        { plan },
        (given) => given.plan.isBooked,
    ).then(() => {
        closeOthers(input);
        closeCash.runAsStep({ input: { orderId: input.orderId } });
    });
    return when(
        'medusa-takes-the-payment',
        { plan },
        (given) => given.plan.isBooked && given.plan.isAtMedusa,
    ).then(() =>
        takePayment.runAsStep({
            input: { attemptId: input.paymentId, orderId: input.orderId },
        }),
    );
}

function tellAboutAttempt(
    input: WorkflowData<SettlePaymentInput>,
    plan: WorkflowData<SettlePlan>,
): void {
    when(
        'customer-hears-of-the-attempt',
        { plan },
        ({ plan: { decision, tellsCustomer } }) =>
            tellsCustomer &&
            (decision === PaymentDecision.Wait ||
                decision === PaymentDecision.Failed),
    ).then(() => {
        const told = readAttemptMessage(
            transform({ input, plan }, (given) => ({
                input: given.input,
                kind:
                    given.plan.decision === PaymentDecision.Wait
                        ? MessageKind.OrderOnHold
                        : MessageKind.PaymentFailed,
            })),
        );
        queueMessage(
            transform({ told }, (given) => given.told.message),
        ).config({ name: 'queue-message-of-attempt' });
        raiseOrderAlerts(told.alerts).config({ name: 'raise-order-failed' });
    });
}

const settleLocked = createWorkflow(
    'settle-payment',
    (input: WorkflowData<SettlePaymentInput>) => {
        const decision = withWholeOrder(input.orderId, () => {
            const plan = planSettle(input);
            takeHoldsOfLatePayment(input, plan);
            const session = bookAtMedusa(input, plan);
            saveOutcome(
                transform({ input, plan, session }, (given) => ({
                    decision: given.plan.decision,
                    input: given.input,
                    sessionId: given.session?.sessionId ?? null,
                })),
            );
            tellAboutAttempt(input, plan);
            raiseOrderAlerts(
                transform({ input, plan }, (given) =>
                    alertsOfSettle(given.input, given.plan),
                ),
            ).config({ name: 'raise-alerts-of-payment' });
            when(
                'order-is-sold-again',
                { plan },
                (given) => given.plan.decision === PaymentDecision.SellAgain,
            ).then(() => {
                settleOrderPoints(readPointsOfSale(input)).config({
                    name: 'settle-points-of-sold-again',
                });
            });
            when(
                'payment-changes-the-order',
                { plan },
                (given) =>
                    given.plan.decision !== PaymentDecision.Receive &&
                    given.plan.decision !== PaymentDecision.Nothing,
            ).then(() => {
                emitEventStep({
                    eventName: ShopEvent.OrderChanged,
                    data: { orderId: input.orderId },
                });
            });
            writeAmountRows(plan.rows).config({
                name: 'write-rows-of-payment',
            });
            when(
                'payment-receives-the-order',
                { plan },
                (given) => given.plan.decision === PaymentDecision.Receive,
            ).then(() => {
                receiveOrder.runAsStep({
                    input: transform({ input, plan }, (given) => ({
                        ...BY_THE_SYSTEM,
                        orderId: given.input.orderId,
                        paidAfterHold: given.plan.paidAfterHold,
                    })),
                });
            });
            return plan.decision;
        });
        return new WorkflowResponse(decision);
    },
);

export async function settlePayment(
    scope: MedusaContainer,
    input: SettlePaymentInput,
): Promise<PaymentDecision> {
    const { result: decision } = await settleLocked(scope).run({ input });
    if (decision === PaymentDecision.PayBack) {
        await returnPayment(scope, input);
    }
    return decision;
}

async function isUnfinished(
    scope: MedusaContainer,
    orderId: string,
): Promise<boolean> {
    const { state } = await readRecord(
        scope.resolve<OrdersService>(ORDERS_MODULE),
        orderId,
    );
    return (
        isUnpaid(state) ||
        (state === OrderState.CancelRequested &&
            (await readLedger(scope, orderId)).length === 0)
    );
}

export async function askMollie(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const isWaiting = await isUnfinished(scope, orderId);
    const attempts = (await readAttempts(scope, orderId)).filter(
        (attempt) =>
            attempt.mollie_id !== null &&
            (mayStillBePaid(attempt) ||
                (isWaiting && attempt.outcome === PaymentOutcome.Booked)),
    );
    for (const { id } of attempts) {
        await settlePayment(scope, { orderId, paymentId: id });
    }
}
