import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    StepResponse,
    when,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { OrderStepInput } from '@minomarkt/shared/shapes/order';
import {
    BookingState,
    PaymentOutcome,
    PaymentState,
} from '@minomarkt/shared/values/order';

import { throwProblem } from '../../lib/problem.ts';
import { PICKUP_MODULE } from '../../modules/pickup/index.ts';
import type { PickupService } from '../../modules/pickup/service.ts';
import { readAttempts } from '../payments/attempts.ts';
import { closeAttempt } from '../payments/close-attempt.ts';
import { settlePayment } from '../payments/settle-payment.ts';
import { checkedOrderId } from './staff-step.ts';
import { withWholeOrder } from './whole-order.ts';

const MOST_TRIES = 3;

export interface UnbookedPayment {
    readonly paymentId: string | null;
}

const readUnbookedPayment = createStep(
    'read-unbooked-payment',
    async ({ orderId }: { orderId: string }, { container }) => {
        const paid = (await readAttempts(container, orderId)).find(
            ({ outcome, state }) =>
                state === PaymentState.Paid && outcome === PaymentOutcome.None,
        );
        const unbooked: UnbookedPayment = { paymentId: paid?.id ?? null };
        return new StepResponse(unbooked);
    },
);

export const freePlace = createStep(
    'free-place',
    async ({ orderId }: { orderId: string }, { container }) => {
        const freed = await container
            .resolve<PickupService>(PICKUP_MODULE)
            .free(container, { orderId });
        return new StepResponse(freed?.id ?? null, freed ? orderId : null);
    },
    async (orderId, { container }) => {
        if (orderId) {
            await container
                .resolve<PickupService>(PICKUP_MODULE)
                .bringBack(container, orderId);
        }
    },
);

export async function readActiveBooking(
    scope: MedusaContainer,
    orderId: string,
) {
    const [booking] = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupBookings(
            { order_id: orderId, state: BookingState.Active },
            { take: 1 },
        );
    return booking ?? null;
}

export function afterOpenPayment(
    input: WorkflowData<OrderStepInput>,
    check: () => void,
    carryOut: () => void,
): WorkflowData<UnbookedPayment> {
    const orderId = checkedOrderId(input);
    return withWholeOrder(orderId, () => {
        check();
        closeAttempt({ orderId });
        const unbooked = readUnbookedPayment({ orderId });
        when(
            'every-payment-is-booked',
            { unbooked },
            (given) => given.unbooked.paymentId === null,
        ).then(carryOut);
        return unbooked;
    });
}

export async function bookAndRepeat(
    scope: MedusaContainer,
    orderId: string,
    run: () => Promise<{ readonly result: UnbookedPayment }>,
): Promise<void> {
    for (let turn = 0; turn < MOST_TRIES; turn += 1) {
        const { paymentId } = (await run()).result;
        if (paymentId === null) {
            return;
        }
        await settlePayment(scope, { orderId, paymentId });
    }
    throwProblem(ProblemCode.Busy, {});
}
