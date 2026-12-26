import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Day } from '@minomarkt/shared/shapes/basics';
import type { MoveOrderInput } from '@minomarkt/shared/shapes/order';
import { OrderState } from '@minomarkt/shared/values/order';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { withOrderLock } from '../../lib/locks.ts';
import { throwProblem } from '../../lib/problem.ts';
import { DISH_MODULE } from '../../modules/dish/index.ts';
import type { DishService } from '../../modules/dish/service.ts';
import { chosenTimeOf, TimeRule } from '../../modules/pickup/times.ts';
import { logAction } from '../access/log-action.ts';
import { idOfActor } from '../place/change-state.ts';
import {
    type MovableOrder,
    moveBooking,
    putBookingBack,
    readMovableOrder,
} from './move-booking.ts';
import { followTaxDay, readTaxDay } from './move-tax-day.ts';
import { checkedOrderId, orRefuse } from './staff-step.ts';

export const NOT_PICKED_UP_YET: readonly OrderState[] = [
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
];

const OrderedDishes = z
    .array(
        z.object({
            product_id: z.string().nullable(),
            product_title: z.string().nullable(),
            title: z.string(),
        }),
    )
    .transform((items) =>
        items.flatMap(({ product_id: id, product_title, title }) =>
            id === null ? [] : [{ id, name: product_title ?? title }],
        ),
    );

async function readPreorderedDish(
    scope: MedusaContainer,
    orderId: string,
    day: Day,
) {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph(
            {
                entity: 'order',
                fields: [
                    'items.product_id',
                    'items.product_title',
                    'items.title',
                ],
                filters: { id: orderId },
            },
            { throwIfKeyNotFound: true },
        );
    const dishes = OrderedDishes.parse(data[0]?.items ?? []);
    const details = await scope
        .resolve<DishService>(DISH_MODULE)
        .listDishDetails({
            preorder_day: day,
            product_id: dishes.map(({ id }) => id),
        });
    const preordered = new Set(details.map(({ product_id }) => product_id));
    const dish = dishes.find(({ id }) => preordered.has(id)) ?? dishes[0];
    if (!dish) {
        throw new Error(`Order ${orderId} has no dish for its preorder.`);
    }
    return dish;
}

async function checkNewTime(
    scope: MedusaContainer,
    { booking, record }: MovableOrder,
    { orderId, otherPreorderDay, pickup }: MoveOrderInput,
): Promise<void> {
    const { day, end, start } = chosenTimeOf({
        endsAt: booking.ends_at,
        startsAt: booking.starts_at,
    });
    if (
        pickup.day === day &&
        pickup.start === start &&
        pickup.end === end
    ) {
        throwProblem(ProblemCode.AlreadyDone, {
            at: null,
            person: null,
            state: record.state,
        });
    }
    const { preorder_day: preorderDay } = record;
    if (
        preorderDay !== null &&
        !otherPreorderDay &&
        pickup.day !== preorderDay &&
        pickup.day !== day
    ) {
        throwProblem(ProblemCode.PreorderOtherDay, {
            day: preorderDay,
            dish: await readPreorderedDish(scope, orderId, preorderDay),
        });
    }
}

const moveToChosenTime = createStep(
    'move-to-chosen-time',
    async (input: MoveOrderInput, { container }) =>
        orRefuse(
            container,
            {
                action: StaffAction.OrderMove,
                actor: input.actor,
                channel: input.channel,
                subject: input.orderId,
            },
            async () => {
                const order = await readMovableOrder(
                    container,
                    input,
                    NOT_PICKED_UP_YET,
                );
                await checkNewTime(container, order, input);
                return moveBooking(container, order, {
                    mayGoOver: input.overTheLimit
                        ? { person: idOfActor(input.actor) }
                        : null,
                    wanted: {
                        chosen: input.pickup,
                        onlyDay: input.pickup.day,
                        rule: TimeRule.Offered,
                    },
                });
            },
        ),
    putBookingBack,
);

export const moveOrder = createWorkflow(
    'move-order',
    (input: WorkflowData<MoveOrderInput>) => {
        const orderId = checkedOrderId(input);
        const moved = withOrderLock(orderId, () => {
            const taxDayBefore = readTaxDay({ orderId });
            const booked = moveToChosenTime(input);
            followTaxDay(
                transform({ booked, orderId, taxDayBefore }, (given) => ({
                    moveId: given.booked.moveId,
                    orderId: given.orderId,
                    taxDayBefore: given.taxDayBefore,
                })),
            );
            emitEventStep({
                eventName: ShopEvent.OrderChanged,
                data: { orderId },
            });
            logAction(
                transform({ booked, input }, (given) => ({
                    action: StaffAction.OrderMove,
                    channel: given.input.channel,
                    details: {
                        full: given.booked.full,
                        newStart: given.booked.newStart,
                        oldStart: given.booked.oldStart,
                    },
                    key: given.input.key,
                    person: given.input.actor,
                    result: ActionResult.Done,
                    subject: given.input.orderId,
                    title: `#${given.booked.number}`,
                })),
            );
            return booked;
        });
        return new WorkflowResponse(moved);
    },
);
