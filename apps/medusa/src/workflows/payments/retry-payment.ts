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
import type { Moment } from '@minomarkt/shared/shapes/basics';
import type {
    PlacedOrder,
    RetryPaymentInput,
} from '@minomarkt/shared/shapes/order';
import { OrderState } from '@minomarkt/shared/values/order';

import { throwProblem } from '~/lib/problem';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { withWholeOrder } from '~/workflows/orders/whole-order';
import { readOrderRecord, refuseOrder } from '~/workflows/place/change-state';
import { orderWaiting } from '~/workflows/place/order-received';

import {
    findSamePress,
    isOpenAttempt,
    isPaidButNotSettled,
    readAttempts,
} from './attempts';
import { askMollie } from './settle-payment';
import { startPayment } from './start-payment';
import { takeAgain } from './take-again';
import {
    answerFor,
    hasLostHold,
    isUnpaid,
    readNewHoldEnd,
    requireWelcomeOffer,
} from './unpaid-order';

type RetryInput = Pick<
    RetryPaymentInput,
    'actor' | 'cardToken' | 'channel' | 'orderId'
>;

interface RetryPlan {
    readonly holdUntil: Moment;
    readonly isExpired: boolean;
    readonly needsHold: boolean;
}

const planRetry = createStep(
    'plan-retry',
    async ({ cardToken, orderId }: RetryInput, { container }) => {
        const record = await readOrderRecord(container, orderId);
        if (!isUnpaid(record.state)) {
            return refuseOrder(container, record.order_id);
        }
        const samePress = findSamePress(
            await readAttempts(container, orderId),
            orderId,
            cardToken,
        );
        if (
            samePress &&
            !isOpenAttempt(samePress) &&
            !isPaidButNotSettled(samePress)
        ) {
            throwProblem(ProblemCode.PaymentNotPossible, {});
        }
        await requireWelcomeOffer(container, record);
        const plan: RetryPlan = {
            holdUntil: await readNewHoldEnd(),
            isExpired: record.state === OrderState.PaymentExpired,
            needsHold: hasLostHold(record, new Date()),
        };
        return new StepResponse(plan);
    },
);

const saveNewHold = createStep(
    'save-new-hold',
    async (
        {
            holdUntil,
            orderId,
        }: Pick<RetryPlan, 'holdUntil'> & {
            orderId: string;
        },
        { container },
    ) => {
        const { hold_until: before, id } = await readOrderRecord(
            container,
            orderId,
        );
        await container
            .resolve<OrdersService>(ORDERS_MODULE)
            .updateOrderRecords({ id, hold_until: new Date(holdUntil) });
        return new StepResponse(undefined, { before, id });
    },
    async (saved, { container }) => {
        if (saved) {
            const { before, id } = saved;
            await container
                .resolve<OrdersService>(ORDERS_MODULE)
                .updateOrderRecords({
                    id,
                    hold_until: before === null ? null : new Date(before),
                });
        }
    },
);

const holdAgain = createWorkflow(
    'retry-payment',
    (input: WorkflowData<RetryInput>) => {
        withWholeOrder(input.orderId, () => {
            const plan = planRetry(input);
            when(
                'order-lost-its-hold',
                { plan },
                (given) => given.plan.needsHold,
            ).then(() => {
                takeAgain(
                    transform({ input, plan }, (given) => ({
                        holdUntil: given.plan.holdUntil,
                        mayGoOver: false,
                        orderId: given.input.orderId,
                    })),
                );
            });
            when(
                'order-still-waits',
                { plan },
                (given) => given.plan.needsHold && !given.plan.isExpired,
            ).then(() => {
                saveNewHold({
                    holdUntil: plan.holdUntil,
                    orderId: input.orderId,
                });
            });
            when(
                'order-waits-again',
                { plan },
                (given) => given.plan.isExpired,
            ).then(() => {
                orderWaiting(
                    transform({ input, plan }, (given) => ({
                        actor: given.input.actor,
                        channel: given.input.channel,
                        holdUntil: given.plan.holdUntil,
                        orderId: given.input.orderId,
                    })),
                );
            });
        });
        return new WorkflowResponse(input.orderId);
    },
);

export async function retryPayment(
    scope: MedusaContainer,
    input: RetryPaymentInput,
): Promise<PlacedOrder> {
    const { actor, cardToken, channel, orderId } = input;
    const before = await readOrderRecord(scope, orderId);
    await askMollie(scope, orderId);
    const { state } = await readOrderRecord(scope, orderId);
    if (isUnpaid(before.state) && state === OrderState.Received) {
        return answerFor(scope, orderId, null);
    }
    await holdAgain(scope).run({
        input: { actor, cardToken, channel, orderId },
    });
    const { result } = await startPayment(scope).run({ input });
    return answerFor(scope, orderId, result.payAddress);
}
