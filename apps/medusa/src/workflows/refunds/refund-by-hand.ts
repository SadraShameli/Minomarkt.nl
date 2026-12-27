import type {
    MedusaContainer,
    WorkflowTransaction,
} from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { refundPaymentWorkflow } from '@medusajs/medusa/core-flows';
import { toEuros } from '@minomarkt/money';
import { captureError } from '@minomarkt/observability/logger';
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

import { readProblem, throwProblem } from '~/lib/problem';
import { readLastChange, readRecord } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { writeRefused } from '~/modules/staff/access/log';

import { logAction } from '../access/log-action.ts';
import { withWholeOrder } from '../orders/whole-order.ts';
import { readStateOfNow } from '../place/change-state.ts';
import { readOrderMoney } from '../place/read-order-money.ts';
import { bookRefund, takeBookingsBack } from './book-refund.ts';
import { continueCancel } from './cancel-order.ts';
import { type RefundToSave, saveRefundRecords } from './save-refund-records.ts';
import {
    leftAtMedusa,
    type MedusaRefund,
    readAtMedusa,
    readRefund,
    readRefundAtMedusa,
    writeRefundTransaction,
} from './send-refund.ts';

interface OwnRefund {
    readonly orderId: string;
    readonly refundId: string;
}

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

interface Telling {
    readonly atMedusa: MedusaRefund | null;
}

async function planAtMedusa(
    scope: MedusaContainer,
    refundId: string,
): Promise<MedusaRefund | null> {
    const refund = await readRefund(scope, refundId);
    const [cash] =
        refund.cash_payment_id === null || refund.refund_id !== null
            ? []
            : await scope
                  .resolve<PaymentsService>(PAYMENTS_MODULE)
                  .listCashPayments({ id: refund.cash_payment_id });
    if (!cash) {
        return null;
    }
    const payment = await readAtMedusa(scope, cash.payment_id);
    const mayRefund =
        payment !== null &&
        !payment.refunds.some((row) => row.idempotency_key === refund.key) &&
        leftAtMedusa(payment, new Set()) >= refund.amount_cents;
    return mayRefund
        ? {
              amount: toEuros(refund.amount_cents),
              idempotency_key: refund.key,
              payment_id: cash.payment_id,
          }
        : null;
}

const planTelling = createStep(
    'plan-telling-medusa',
    async ({ refundId }: OwnRefund, { container }) =>
        new StepResponse<Telling>({
            atMedusa: await planAtMedusa(container, refundId),
        }),
);

const refundAtMedusa = createWorkflow(
    'refund-by-hand-at-medusa',
    (input: WorkflowData<OwnRefund>) => {
        withWholeOrder(input.orderId, () => {
            const plan = planTelling(input);
            when(
                'medusa-does-not-know-the-refund',
                { plan },
                (given) => given.plan.atMedusa !== null,
            ).then(() => {
                refundPaymentWorkflow.runAsStep({
                    input: transform({ plan }, (given) => {
                        const { atMedusa } = given.plan;
                        if (atMedusa === null) {
                            throw new Error('Medusa knows this refund.');
                        }
                        return atMedusa;
                    }),
                });
            });
        });
        return new WorkflowResponse(input.refundId);
    },
);

const saveMedusaId = createStep(
    'save-medusa-refund',
    async ({ refundId }: OwnRefund, { container }) => {
        const { refund_id: before } = await readRefund(container, refundId);
        const known = await readRefundAtMedusa(container, refundId);
        if (known !== null) {
            await container
                .resolve<PaymentsService>(PAYMENTS_MODULE)
                .updateRefundRecords({ id: refundId, refund_id: known.id });
        }
        return new StepResponse(refundId, { before, refundId });
    },
    async (saved, { container }) => {
        if (saved) {
            await container
                .resolve<PaymentsService>(PAYMENTS_MODULE)
                .updateRefundRecords({
                    id: saved.refundId,
                    refund_id: saved.before,
                });
        }
    },
);

const keepMedusaRefund = createWorkflow(
    'keep-refund-of-medusa',
    (input: WorkflowData<OwnRefund>) => {
        withWholeOrder(input.orderId, () => {
            writeRefundTransaction({
                orderId: input.orderId,
                refundId: input.refundId,
            });
            saveMedusaId(input);
        });
        return new WorkflowResponse(input.refundId);
    },
);

export async function tellMedusa(
    scope: MedusaContainer,
    input: OwnRefund,
): Promise<void> {
    await refundAtMedusa(scope).run({ input });
    await keepMedusaRefund(scope).run({ input });
}

async function finishWaitingCancel(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const [{ state }, { leftToRefundCents, onTheWayCents }] = await Promise.all(
        [
            readRecord(scope.resolve<OrdersService>(ORDERS_MODULE), orderId),
            readOrderMoney(scope, orderId),
        ],
    );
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
            await tellMedusa(scope, { orderId: input.orderId, refundId });
        } catch (error) {
            captureError(
                new Error('Medusa did not take a refund by hand', {
                    cause: error,
                }),
            );
        }
    }
    await finishWaitingCancel(scope, input.orderId);
    return refundIds;
}
