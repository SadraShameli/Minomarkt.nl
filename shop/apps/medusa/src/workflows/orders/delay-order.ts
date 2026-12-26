import {
    createStep,
    createWorkflow,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { addMinutes, timeOf } from '@minomarkt/shared/dates';
import { ShopEvent } from '@minomarkt/shared/events';
import type { DelayOrderInput } from '@minomarkt/shared/shapes/order';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { withOrderLock } from '../../lib/locks.ts';
import { TimeRule } from '../../modules/pickup/times.ts';
import { logAction } from '../access/log-action.ts';
import { SubjectType } from '../messages/person-message.ts';
import { queueMessage } from '../messages/queue-message.ts';
import {
    moveBooking,
    putBookingBack,
    readMovableOrder,
} from './move-booking.ts';
import { readMessageOrderStep, smsValuesOf } from './order-messages.ts';
import { checkedOrderId, orRefuse } from './staff-step.ts';

const DELAY_MINUTES = 15;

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
                return moveBooking(container, order, {
                    mayGoOver: null,
                    wanted: {
                        endsAt: addMinutes(ends_at, DELAY_MINUTES),
                        rule: TimeRule.Later,
                        startsAt: addMinutes(starts_at, DELAY_MINUTES),
                    },
                });
            },
        ),
    putBookingBack,
);

export const delayOrder = createWorkflow(
    'delay-order',
    (input: WorkflowData<DelayOrderInput>) => {
        const orderId = checkedOrderId(input);
        const moved = withOrderLock(orderId, () => {
            const delayed = delayBooking(input);
            const order = readMessageOrderStep({
                orderId,
                state: delayed.state,
            });
            const answer = queueMessage(
                transform({ delayed, order }, (given) => ({
                    key: `order:${given.order.orderId}:${MessageKind.OrderDelayedSms}:${given.delayed.moveId}`,
                    kind: MessageKind.OrderDelayedSms,
                    subject: { type: SubjectType.Order, id: given.order.orderId },
                    values: {
                        ...smsValuesOf(given.order.customer),
                        start: timeOf(new Date(given.delayed.newStart)),
                    },
                })),
            );
            emitEventStep({
                eventName: ShopEvent.OrderChanged,
                data: { orderId },
            });
            logAction(
                transform({ delayed, input }, (given) => ({
                    action: StaffAction.OrderDelay,
                    channel: given.input.channel,
                    details: {
                        minutes: DELAY_MINUTES,
                        newStart: given.delayed.newStart,
                        oldStart: given.delayed.oldStart,
                    },
                    key: given.input.key,
                    person: given.input.actor,
                    result: ActionResult.Done,
                    subject: given.input.orderId,
                })),
            );
            return transform({ answer, delayed }, (given) => ({
                ...given.delayed,
                isTold: typeof given.answer !== 'string',
            }));
        });
        return new WorkflowResponse(moved);
    },
);
