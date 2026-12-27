import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StartPaymentInput } from '@minomarkt/shared/shapes/order';
import {
    OrderState,
    PaymentOutcome,
    PaymentPurpose,
    PaymentState,
    type PayMethod,
} from '@minomarkt/shared/values/order';

import { throwProblem } from '../../lib/problem.ts';
import {
    type OrderRow,
    readLastChange,
    readRecord,
} from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { withWholeOrder } from '../orders/whole-order.ts';
import { readStateOfNow } from '../place/change-state.ts';
import { readOrderMoney } from '../place/read-order-money.ts';
import {
    type AttemptRow,
    closeOneAttempt,
    isOpenAttempt,
    makeAttempt,
    readAttempts,
    repeatAttempt,
    sendNewAttempt,
} from './attempts.ts';
import { attemptOnSession } from './medusa-payments.ts';

export interface StartedPayment {
    readonly attemptId: string;
    readonly payAddress: string | null;
}

interface WantedPayment {
    readonly amountCents: number;
    readonly method: PayMethod | null;
    readonly purpose: PaymentPurpose;
}

const PAYABLE_STATES: readonly OrderState[] = [
    OrderState.WaitingForPayment,
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
];

const STARTED_STATES: readonly PaymentState[] = [
    PaymentState.Open,
    PaymentState.Pending,
    PaymentState.Paid,
];

export function isWanted(
    attempt: Pick<AttemptRow, 'amount_cents' | 'method' | 'state'>,
    { amountCents, method }: Pick<WantedPayment, 'amountCents' | 'method'>,
): boolean {
    if (attempt.state === PaymentState.Paid) {
        return true;
    }
    return (
        STARTED_STATES.includes(attempt.state) &&
        attempt.amount_cents === amountCents &&
        (method === null || attempt.method === method)
    );
}

export async function openAttempt(
    scope: MedusaContainer,
    order: OrderRow,
    wanted: WantedPayment,
    cardToken: string | null,
): Promise<AttemptRow> {
    const open = (await readAttempts(scope, order.order_id)).filter(
        isOpenAttempt,
    );
    for (const known of open) {
        const attempt =
            known.state === PaymentState.Creating
                ? await repeatAttempt(scope, known, order)
                : known;
        if (
            attempt.state === PaymentState.Creating ||
            isWanted(attempt, wanted)
        ) {
            return attempt;
        }
        if (isOpenAttempt(attempt)) {
            const closed = await closeOneAttempt(scope, attempt);
            if (closed.state === PaymentState.Paid) {
                return closed;
            }
        }
    }
    const attempt = await makeAttempt(scope, {
        ...wanted,
        orderId: order.order_id,
    });
    return sendNewAttempt(scope, attempt, order, cardToken);
}

const openAttemptStep = createStep(
    { name: 'open-attempt', maxRetries: 0 },
    async (
        { cardToken, method, orderId }: StartPaymentInput,
        { container },
    ) => {
        const orders = container.resolve<OrdersService>(ORDERS_MODULE);
        const [record, money, attempts] = await Promise.all([
            readRecord(orders, orderId),
            readOrderMoney(container, orderId),
            readAttempts(container, orderId),
        ]);
        if (
            !PAYABLE_STATES.includes(record.state) ||
            money.openCents <= 0
        ) {
            throwProblem(
                ProblemCode.NotPossibleNow,
                await readStateOfNow(
                    container,
                    record.state,
                    await readLastChange(orders, orderId),
                ),
            );
        }
        const purpose = attempts.some(
            ({ outcome }) => outcome === PaymentOutcome.Booked,
        )
            ? PaymentPurpose.Difference
            : PaymentPurpose.Order;
        const attempt = await openAttempt(
            container,
            record,
            { amountCents: money.openCents, method, purpose },
            cardToken,
        );
        return new StepResponse({
            attemptId: attempt.id,
            payAddress: attempt.pay_address,
            state: attempt.state,
            hasSession:
                record.state === OrderState.WaitingForPayment ||
                attempt.purpose === PaymentPurpose.Difference,
        });
    },
);

const requireStarted = createStep(
    'require-started-payment',
    async ({ state }: { state: PaymentState }) => {
        if (state === PaymentState.Creating) {
            throwProblem(ProblemCode.PaymentUnanswered, {});
        }
        if (!STARTED_STATES.includes(state)) {
            throwProblem(ProblemCode.PaymentNotPossible, {});
        }
        return new StepResponse(state);
    },
);

export const startPayment = createWorkflow(
    'start-payment',
    (input: WorkflowData<StartPaymentInput>) => {
        const attempt = withWholeOrder(input.orderId, () => {
            const opened = openAttemptStep(input);
            requireStarted(opened);
            when(
                'attempt-has-a-session',
                { opened },
                (given) =>
                    given.opened.hasSession &&
                    given.opened.state !== PaymentState.Paid,
            ).then(() => {
                attemptOnSession.runAsStep({
                    input: transform({ input, opened }, (given) => ({
                        attemptId: given.opened.attemptId,
                        orderId: given.input.orderId,
                    })),
                });
            });
            return opened;
        });
        return new WorkflowResponse(
            transform(
                { attempt },
                (given): StartedPayment => ({
                    attemptId: given.attempt.attemptId,
                    payAddress: given.attempt.payAddress,
                }),
            ),
        );
    },
);
