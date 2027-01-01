import {
    createStep,
    createWorkflow,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { addMinutes } from '@minomarkt/shared/dates';
import { DELAY_MINUTES } from '@minomarkt/shared/pickup-steps';
import type { DelayOrderInput } from '@minomarkt/shared/shapes/order';
import { OrderState } from '@minomarkt/shared/values/order';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { MoveKind } from '~/modules/pickup/stored-move';
import { TimeRule } from '~/modules/pickup/times';

import { followMove } from './follow-move';
import { moveBooking, putBookingBack, readMovableOrder } from './move-booking';
import { checkedOrderId, orRefuse } from './staff-step';
import { withWholeOrder } from './whole-order';

const IN_THE_KITCHEN: readonly OrderState[] = [
    OrderState.Received,
    OrderState.Preparing,
];

const delayBooking = createStep(
    'delay-booking',
    async (input: DelayOrderInput, { container }) =>
        orRefuse(
            container,
            {
                action: StaffAction.OrderDelay,
                actor: input.actor,
                channel: input.channel,
                subject: input.orderId,
            },
            async () => {
                const order = await readMovableOrder(
                    container,
                    input,
                    IN_THE_KITCHEN,
                );
                const { ends_at, starts_at } = order.booking;
                return moveBooking(
                    container,
                    order,
                    {
                        mayGoOver: null,
                        wanted: {
                            endsAt: addMinutes(ends_at, DELAY_MINUTES),
                            rule: TimeRule.Later,
                            startsAt: addMinutes(starts_at, DELAY_MINUTES),
                        },
                    },
                    { ...input, kind: MoveKind.Delay },
                );
            },
        ),
    putBookingBack,
);

export const delayOrder = createWorkflow(
    'delay-order',
    (input: WorkflowData<DelayOrderInput>) => {
        const orderId = checkedOrderId(input);
        const moved = withWholeOrder(orderId, () => {
            const delayed = delayBooking(input);
            const told = followMove.runAsStep({ input: { orderId } });
            return transform({ delayed, told }, (given) => ({
                ...given.delayed,
                isTold: given.told.isTold,
            }));
        });
        return new WorkflowResponse(moved);
    },
);
