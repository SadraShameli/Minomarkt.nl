import type { MedusaContainer } from '@medusajs/framework/types';
import { generateEntityId } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { OrderStepInput } from '@minomarkt/shared/shapes/order';
import { AmountRowKind, OrderState } from '@minomarkt/shared/values/order';

import { throwProblem } from '../../lib/problem.ts';
import { PointsCause } from '../../modules/points/service.ts';
import { readOrderMoney } from '../place/read-order-money.ts';
import {
    type NewAmountRows,
    readLedger,
    writeAmountRows,
} from '../place/write-amount-rows.ts';
import { rowsToReverse } from '../refunds/finish-cancel.ts';
import {
    afterOpenPayment,
    bookAndRepeat,
    freePlace,
    readActiveBooking,
} from './last-step.ts';
import { settleOrderPoints } from './order-points.ts';
import { readOrderPoints } from './read-order-points.ts';
import { finishStaffStep, requireStaffStep } from './staff-step.ts';

export async function requireTimePassed(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const booking = await readActiveBooking(scope, orderId);
    if (booking !== null && booking.ends_at > new Date()) {
        throwProblem(ProblemCode.NotPossibleNow, {
            at: booking.ends_at.toISOString(),
            person: null,
            state: OrderState.Ready,
        });
    }
}

const checkNotPickedUp = createStep(
    'check-not-picked-up',
    async (input: OrderStepInput, { container }) => {
        await requireStaffStep(
            container,
            { ...input, to: OrderState.NotPickedUp },
            () => requireTimePassed(container, input.orderId),
        );
        return new StepResponse(input.orderId);
    },
);

const planReversed = createStep(
    'plan-reversed-rows',
    async ({ orderId }: { orderId: string }, { container }) => {
        const [{ openCents }, ledger] = await Promise.all([
            readOrderMoney(container, orderId),
            readLedger(container, orderId),
        ]);
        const rows: NewAmountRows = {
            bookedOn: null,
            kind: AmountRowKind.Reversed,
            orderId,
            paidAfterHold: false,
            rows: openCents > 0 ? rowsToReverse(ledger, openCents) : [],
            sourceId: generateEntityId(undefined, 'notpicked'),
        };
        return new StepResponse(rows);
    },
);

const readPointsOfNoPickup = createStep(
    'read-points-of-no-pickup',
    async ({ orderId }: { orderId: string }, { container }) =>
        new StepResponse(
            await readOrderPoints(
                container,
                orderId,
                PointsCause.NotPickedUp,
                OrderState.NotPickedUp,
            ),
        ),
);

const carryOutNotPickedUp = createWorkflow(
    'leave-order-behind',
    (input: WorkflowData<OrderStepInput>) => {
        const { orderId } = input;
        writeAmountRows([planReversed({ orderId })]);
        freePlace({ orderId });
        settleOrderPoints(readPointsOfNoPickup({ orderId }));
        finishStaffStep(input, OrderState.NotPickedUp);
        return new WorkflowResponse(orderId);
    },
);

const notPickedUpLocked = createWorkflow(
    'not-picked-up',
    (input: WorkflowData<OrderStepInput>) =>
        new WorkflowResponse(
            afterOpenPayment(
                input,
                () => {
                    checkNotPickedUp(input);
                },
                () => {
                    carryOutNotPickedUp.runAsStep({ input });
                },
            ),
        ),
);

export async function notPickedUp(
    scope: MedusaContainer,
    input: OrderStepInput,
): Promise<void> {
    await bookAndRepeat(scope, input.orderId, () =>
        notPickedUpLocked(scope).run({ input }),
    );
}
