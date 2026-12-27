import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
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
    cancelOrderWorkflow,
    emitEventStep,
} from '@medusajs/medusa/core-flows';
import { type LedgerRow, openRows } from '@minomarkt/money';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { RateAmounts } from '@minomarkt/shared/shapes/amounts';
import type { FinishCancelInput } from '@minomarkt/shared/shapes/refund';
import {
    AmountRowKind,
    CancelCause,
    OrderState,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';

import { throwProblem } from '../../lib/problem.ts';
import {
    type OrderRow,
    readRecord,
    StepKind,
} from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import {
    NEVER_RECEIVED,
    type OrderAlert,
    orderCancelledAlert,
    raiseOrderAlerts,
} from '../orders/alerts.ts';
import {
    queueCancelled,
    queueUnpaid,
    readMessageOrderStep,
} from '../orders/order-messages.ts';
import { withWholeOrder } from '../orders/whole-order.ts';
import { changeState } from '../place/change-state.ts';
import {
    type OrderMoney,
    readOrderMoney,
} from '../place/read-order-money.ts';
import {
    type NewAmountRows,
    readLedger,
    writeAmountRows,
} from '../place/write-amount-rows.ts';
import { freeDishStock } from '../stock/dish-stock.ts';
import {
    cancelOpenFulfillment,
    findOpenFulfillment,
} from './cancel-open-fulfillment.ts';

export const CancelMessage = {
    Cancelled: 'cancelled',
    Unpaid: 'unpaid',
    None: 'none',
} as const;

export type CancelMessage = (typeof CancelMessage)[keyof typeof CancelMessage];

interface CancelPlan {
    readonly attemptId: string | null;
    readonly cause: CancelCause | null;
    readonly fulfillmentId: string | null;
    readonly isCancelled: boolean;
    readonly message: CancelMessage;
    readonly requestId: string;
    readonly rows: readonly NewAmountRows[];
}

export function messageOfCancel(
    cause: CancelCause | null,
    record: Pick<OrderRow, 'received_at'>,
    { paidCents }: Pick<OrderMoney, 'paidCents'>,
): CancelMessage {
    if (cause === CancelCause.Changed) {
        return CancelMessage.None;
    }
    return record.received_at === null && paidCents === 0
        ? CancelMessage.Unpaid
        : CancelMessage.Cancelled;
}

export function cancellationOf({
    message,
    requestId,
}: Pick<CancelPlan, 'message' | 'requestId'>): string {
    return message === CancelMessage.Unpaid ? NEVER_RECEIVED : requestId;
}

export function rowsToReverse(
    ledger: readonly LedgerRow[],
    openCents: number,
): RateAmounts[] {
    const ledgerCents = ledger.reduce((sum, row) => sum + row.netCents, 0);
    return openRows(ledger, Math.min(openCents, ledgerCents));
}

async function isCancelledAtMedusa(
    scope: MedusaContainer,
    orderId: string,
): Promise<boolean> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph(
            {
                entity: 'order',
                fields: ['canceled_at'],
                filters: { id: orderId },
            },
            { throwIfKeyNotFound: true },
        );
    return Boolean(data[0]?.canceled_at);
}

const planFinish = createStep(
    'plan-finish-cancel',
    async ({ orderId }: FinishCancelInput, { container }) => {
        const orders = container.resolve<OrdersService>(ORDERS_MODULE);
        const [record, money, requests] = await Promise.all([
            readRecord(orders, orderId),
            readOrderMoney(container, orderId),
            orders.listOrderStateChanges(
                { order_id: orderId, to_state: OrderState.CancelRequested },
                { order: { changed_at: 'DESC' }, take: 1 },
            ),
        ]);
        const [request] = requests;
        const isCancelled = record.state === OrderState.Cancelled;
        const stateOfNow = {
            state: record.state,
            person: null,
            at: request?.changed_at.toISOString() ?? null,
        };
        if (isCancelled && (await isCancelledAtMedusa(container, orderId))) {
            throwProblem(ProblemCode.AlreadyDone, stateOfNow);
        }
        const isReady =
            isCancelled || record.state === OrderState.CancelRequested;
        if (
            !request ||
            !isReady ||
            money.leftToRefundCents > 0 ||
            money.onTheWayCents > 0
        ) {
            return throwProblem(ProblemCode.NotPossibleNow, stateOfNow);
        }
        const [lastAttempt] = await container
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listMolliePayments(
                { order_id: orderId },
                { order: { attempt: 'DESC' }, take: 1 },
            );
        const plan: CancelPlan = {
            attemptId: lastAttempt?.id ?? null,
            cause: request.cause,
            fulfillmentId: await findOpenFulfillment(container, orderId),
            isCancelled,
            message: messageOfCancel(request.cause, record, money),
            requestId: request.id,
            rows: [
                {
                    orderId,
                    kind: AmountRowKind.Reversed,
                    sourceId: request.id,
                    rows: rowsToReverse(
                        await readLedger(container, orderId),
                        money.openCents,
                    ),
                    bookedOn: null,
                    paidAfterHold: false,
                },
            ],
        };
        return new StepResponse(plan);
    },
);

const tellCancel = createWorkflow(
    'tell-cancel',
    (
        input: WorkflowData<
            FinishCancelInput &
                Pick<CancelPlan, 'attemptId' | 'message' | 'requestId'>
        >,
    ) => {
        const message = readMessageOrderStep({
            orderId: input.orderId,
            state: OrderState.Cancelled,
        });
        queueCancelled(
            message,
            transform(
                { input },
                (given) => given.input.message === CancelMessage.Cancelled,
            ),
        );
        queueUnpaid(
            message,
            transform({ input }, (given) => ({
                attemptId: given.input.attemptId,
                isWanted: given.input.message === CancelMessage.Unpaid,
                mayPay: false,
            })),
        );
        raiseOrderAlerts(
            transform({ input, message }, (given): OrderAlert[] => [
                orderCancelledAlert(
                    given.message,
                    cancellationOf(given.input),
                ),
            ]),
        );
        return new WorkflowResponse(input.orderId);
    },
);

export const finishCancel = createWorkflow(
    'finish-cancel',
    (input: WorkflowData<FinishCancelInput>) => {
        withWholeOrder(input.orderId, () => {
            const order = { orderId: input.orderId };
            const plan = planFinish(input);
            cancelOpenFulfillment(input.orderId, plan.fulfillmentId);
            freeDishStock(order);
            when(
                'somebody-hears-of-the-cancel',
                { plan },
                (given) =>
                    !given.plan.isCancelled &&
                    given.plan.message !== CancelMessage.None,
            ).then(() => {
                tellCancel.runAsStep({
                    input: transform({ input, plan }, (given) => ({
                        orderId: given.input.orderId,
                        attemptId: given.plan.attemptId,
                        message: given.plan.message,
                        requestId: given.plan.requestId,
                    })),
                });
            });
            emitEventStep({ eventName: ShopEvent.OrderEnded, data: order });
            when(
                'state-is-not-cancelled-yet',
                { plan },
                (given) => !given.plan.isCancelled,
            ).then(() => {
                writeAmountRows(plan.rows);
                changeState(
                    transform({ input, plan }, (given) => ({
                        orderId: given.input.orderId,
                        to: OrderState.Cancelled,
                        kind: StepKind.Forward,
                        seenState: null,
                        actor: { kind: ActorKind.System } as const,
                        channel: Channel.System,
                        cause: given.plan.cause,
                        reason: null,
                        holdUntil: null,
                    })),
                );
            });
            cancelOrderWorkflow.runAsStep({
                input: { order_id: input.orderId },
            });
        });
        return new WorkflowResponse(input.orderId);
    },
);
