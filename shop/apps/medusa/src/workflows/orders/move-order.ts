import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Day } from '@minomarkt/shared/shapes/basics';
import type { MoveOrderInput } from '@minomarkt/shared/shapes/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';
import { MoveKind } from '~/modules/pickup/stored-move';
import { chosenTimeOf, TimeRule } from '~/modules/pickup/times';
import { idOfActor } from '../place/change-state.ts';
import { followMove } from './follow-move.ts';
import {
    type MovableOrder,
    moveBooking,
    putBookingBack,
    readMovableOrder,
} from './move-booking.ts';
import { checkedOrderId, orRefuse } from './staff-step.ts';
import { withWholeOrder } from './whole-order.ts';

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
                    TO_BE_PICKED_UP,
                );
                await checkNewTime(container, order, input);
                return moveBooking(
                    container,
                    order,
                    {
                        mayGoOver: input.overTheLimit
                            ? { person: idOfActor(input.actor) }
                            : null,
                        wanted: {
                            chosen: input.pickup,
                            onlyDay: input.pickup.day,
                            rule: TimeRule.Offered,
                        },
                    },
                    { ...input, kind: MoveKind.Move },
                );
            },
        ),
    putBookingBack,
);

export const moveOrder = createWorkflow(
    'move-order',
    (input: WorkflowData<MoveOrderInput>) => {
        const orderId = checkedOrderId(input);
        const moved = withWholeOrder(orderId, () => {
            const booked = moveToChosenTime(input);
            followMove.runAsStep({ input: { orderId } });
            return booked;
        });
        return new WorkflowResponse(moved);
    },
);
