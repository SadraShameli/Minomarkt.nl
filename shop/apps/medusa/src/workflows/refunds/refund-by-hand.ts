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
import { refundPaymentWorkflow } from '@medusajs/medusa/core-flows';
import { toEuros } from '@minomarkt/money';
import { dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Day } from '@minomarkt/shared/shapes/basics';
import type { RefundByHandInput } from '@minomarkt/shared/shapes/refund';
import {
    OrderState,
    RefundSource,
    RefundWay,
} from '@minomarkt/shared/values/order';
import { ActorKind, Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { captureException } from '@sentry/bun';

import { readProblem, throwProblem } from '../../lib/problem.ts';
import { readLastChange, readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import { writeRefused } from '../../modules/staff/access/log.ts';
import { logAction } from '../access/log-action.ts';
import { withWholeOrder } from '../orders/whole-order.ts';
import { readStateOfNow } from '../place/change-state.ts';
import { readOrderMoney } from '../place/read-order-money.ts';
import { bookRefund } from './book-refund.ts';
import { continueCancel } from './cancel-order.ts';
import {
    type RefundToSave,
    saveRefundRecords,
} from './save-refund-records.ts';
import { leftAtMedusa, readAtMedusa } from './send-refund.ts';

export function isPossibleDay(day: Day, placedOn: Day, today: Day): boolean {
    return day >= placedOn && day <= today;
}

const checkDay = createStep(
    'check-day-of-refund',
    async ({ day, orderId }: RefundByHandInput, { container }) => {
        const orders = container.resolve<OrdersService>(ORDERS_MODULE);
        const record = await readRecord(orders, orderId);
        if (!isPossibleDay(day, dayOf(record.placed_at), dayOf(new Date()))) {
            throwProblem(
                ProblemCode.NotPossibleNow,
                await readStateOfNow(
                    container,
                    record.state,
                    await readLastChange(orders, orderId),
                ),
            );
        }
        return new StepResponse(day);
    },
);

async function takeBookingsBack(
    scope: MedusaContainer,
    booked: readonly WorkflowTransaction[],
): Promise<void> {
    for (const transaction of booked.toReversed()) {
        await bookRefund(scope).cancel({ transaction });
    }
}

const bookRefunds = createStep(
    'book-refunds-by-hand',
    async (refundIds: readonly string[], { container }) => {
        const booked: WorkflowTransaction[] = [];
        try {
            for (const refundId of refundIds) {
                const { transaction } = await bookRefund(container).run({
                    input: { refundId },
                });
                booked.push(transaction);
            }
        } catch (error) {
            await takeBookingsBack(container, booked);
            throw error;
        }
        return new StepResponse(refundIds.length, booked);
    },
    async (booked, { container }) => {
        await takeBookingsBack(container, booked ?? []);
    },
);

const recordRefund = createWorkflow(
    'refund-by-hand',
    (input: WorkflowData<RefundByHandInput>) => {
        const refundIds = withWholeOrder(input.orderId, () => {
            checkDay(input);
            const saved = saveRefundRecords(
                transform({ input }, ({ input: given }): RefundToSave => ({
                    orderId: given.orderId,
                    amountCents: given.amountCents,
                    source: RefundSource.Staff,
                    person:
                        given.actor.kind === ActorKind.Staff
                            ? {
                                  id: given.actor.staffId,
                                  name: given.actor.name,
                              }
                            : null,
                    reason: given.reason,
                    retryOf: given.triesAgain ?? undefined,
                    byHandOn: given.day,
                })),
            );
            logAction(
                transform({ input, saved }, (given) => ({
                    person: given.input.actor,
                    channel: given.input.channel,
                    action: StaffAction.OrderRefund,
                    subject: given.input.orderId,
                    result: ActionResult.Done,
                    details: {
                        amountCents: given.input.amountCents,
                        refundId: given.saved[0],
                        way: RefundWay.ByHand,
                    },
                    key: given.input.key,
                })),
            );
            bookRefunds(saved);
            return saved;
        });
        return new WorkflowResponse(refundIds);
    },
);

export async function tellMedusa(
    scope: MedusaContainer,
    refundId: string,
): Promise<void> {
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const [refund] = await payments.listRefundRecords({ id: refundId });
    const [cash] = refund?.cash_payment_id
        ? await payments.listCashPayments({ id: refund.cash_payment_id })
        : [];
    if (!refund || !cash || refund.refund_id !== null) {
        return;
    }
    const findAtMedusa = async () => {
        const payment = await readAtMedusa(scope, cash.payment_id);
        return {
            known: payment?.refunds.find(
                (row) => row.idempotency_key === refund.key,
            ),
            leftCents: payment ? leftAtMedusa(payment, new Set()) : 0,
        };
    };
    let atMedusa = await findAtMedusa();
    if (!atMedusa.known && atMedusa.leftCents >= refund.amount_cents) {
        await refundPaymentWorkflow(scope).run({
            input: {
                payment_id: cash.payment_id,
                amount: toEuros(refund.amount_cents),
                idempotency_key: refund.key,
            },
        });
        atMedusa = await findAtMedusa();
    }
    if (atMedusa.known) {
        await payments.updateRefundRecords({
            id: refund.id,
            refund_id: atMedusa.known.id,
        });
    }
}

async function finishWaitingCancel(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const [{ state }, { leftToRefundCents, onTheWayCents }] =
        await Promise.all([
            readRecord(scope.resolve<OrdersService>(ORDERS_MODULE), orderId),
            readOrderMoney(scope, orderId),
        ]);
    if (
        state === OrderState.CancelRequested &&
        leftToRefundCents === 0 &&
        onTheWayCents === 0
    ) {
        await continueCancel(scope, orderId);
    }
}

async function saveByOwner(
    scope: MedusaContainer,
    input: RefundByHandInput,
): Promise<string[]> {
    const { actor, channel, orderId } = input;
    try {
        if (actor.kind !== ActorKind.Staff || actor.role !== Role.Owner) {
            throwProblem(ProblemCode.NotAllowed, {});
        }
        const { result } = await recordRefund(scope).run({ input });
        return result;
    } catch (error) {
        const problem = readProblem(error);
        if (problem) {
            await writeRefused(scope, actor, {
                action: StaffAction.OrderRefund,
                channel,
                details: { problem: problem.code },
                subject: orderId,
            });
        }
        throw error;
    }
}

export async function refundByHand(
    scope: MedusaContainer,
    input: RefundByHandInput,
): Promise<string[]> {
    const refundIds = await saveByOwner(scope, input);
    for (const refundId of refundIds) {
        try {
            await tellMedusa(scope, refundId);
        } catch (error) {
            captureException(
                new Error('Medusa did not take a refund by hand', {
                    cause: error,
                }),
            );
        }
    }
    await finishWaitingCancel(scope, input.orderId);
    return refundIds;
}
