import type { MedusaContainer } from '@medusajs/framework/types';
import { generateEntityId } from '@medusajs/framework/utils';
import { StepResponse } from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import type { OrderStepInput } from '@minomarkt/shared/shapes/order';
import { BookingState, type OrderState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '../../lib/problem.ts';
import {
    type OrderRow,
    readLastChange,
    readRecord,
} from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PICKUP_MODULE } from '../../modules/pickup/index.ts';
import type {
    BookedPlace,
    Booking,
    PickupService,
    PlaceRequest,
} from '../../modules/pickup/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { readStateOfNow } from '../place/change-state.ts';

export interface MovableOrder {
    readonly booking: Booking;
    readonly record: OrderRow;
}

export interface MovedOrder {
    readonly full: boolean;
    readonly moveId: string;
    readonly newStart: Moment;
    readonly number: string;
    readonly oldStart: Moment;
    readonly state: OrderState;
}

type AskedMove = Pick<OrderStepInput, 'orderId' | 'seenStart' | 'seenState'>;

export async function readMovableOrder(
    scope: MedusaContainer,
    { orderId, seenStart, seenState }: AskedMove,
    states: readonly OrderState[],
): Promise<MovableOrder> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const record = await readRecord(orders, orderId);
    const [booking] = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupBookings(
            { order_id: orderId, state: BookingState.Active },
            { take: 1 },
        );
    const isOtherState = seenState !== undefined && seenState !== record.state;
    if (!states.includes(record.state) || !booking || isOtherState) {
        return throwProblem(
            states.includes(record.state) && booking
                ? ProblemCode.ChangedMeanwhile
                : ProblemCode.NotPossibleNow,
            await readStateOfNow(
                scope,
                record.state,
                await readLastChange(orders, orderId),
            ),
        );
    }
    if (
        seenStart !== undefined &&
        new Date(seenStart).getTime() !== booking.starts_at.getTime()
    ) {
        return throwProblem(ProblemCode.ChangedMeanwhile, {
            at: booking.updated_at.toISOString(),
            person: null,
            start: booking.starts_at.toISOString(),
            state: record.state,
        });
    }
    return { booking, record };
}

export async function moveBooking(
    scope: MedusaContainer,
    { booking, record }: MovableOrder,
    request: Pick<PlaceRequest, 'mayGoOver' | 'wanted'>,
): Promise<StepResponse<MovedOrder, BookedPlace>> {
    const [pickup, hours] = await Promise.all([
        readSettings(SettingGroup.Pickup, { fresh: true }),
        readSettings(SettingGroup.Hours, { fresh: true }),
    ]);
    const { day, ends_at, id, over_limit, person, starts_at } = booking;
    const moved = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .move(scope, { ...request, hours, orderId: record.order_id, pickup });
    return new StepResponse(
        {
            full: moved.over_limit,
            moveId: generateEntityId(undefined, 'move'),
            newStart: moved.starts_at.toISOString(),
            number: String(record.visible_number),
            oldStart: starts_at.toISOString(),
            state: record.state,
        },
        { day, ends_at, id, over_limit, person, starts_at },
    );
}

export async function putBookingBack(
    place: BookedPlace | undefined,
    { container }: { container: MedusaContainer },
): Promise<void> {
    if (place) {
        await container.resolve<PickupService>(PICKUP_MODULE).putBack(
            container,
            {
                ...place,
                ends_at: new Date(place.ends_at),
                starts_at: new Date(place.starts_at),
            },
        );
    }
}
