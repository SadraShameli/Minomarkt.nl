import type { MedusaContainer } from '@medusajs/framework/types';
import { generateEntityId } from '@medusajs/framework/utils';
import { StepResponse } from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import type { OrderStepInput } from '@minomarkt/shared/shapes/order';
import { BookingState, type OrderState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '~/lib/problem';
import {
    type OrderRow,
    readLastChange,
    readRecord,
} from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type {
    BookedPlace,
    MovedBooking,
    PickupService,
    PlaceRequest,
} from '~/modules/pickup/service';
import type { MoveKind } from '~/modules/pickup/stored-move';
import { readSettings } from '~/modules/system/settings/read';
import { readTaxDayOfOrder } from '../hooks/tax-day.ts';
import { idOfActor, readStateOfNow } from '../place/change-state.ts';

export interface MovableOrder {
    readonly booking: MovedBooking;
    readonly record: OrderRow;
}

export interface MovedOrder {
    readonly full: boolean;
    readonly newStart: Moment;
    readonly oldStart: Moment;
}

interface MovedBy extends Pick<OrderStepInput, 'actor' | 'channel'> {
    readonly kind: MoveKind;
}

type AskedMove = Pick<OrderStepInput, 'orderId' | 'seenStart' | 'seenState'>;

export async function readMovableOrder(
    scope: MedusaContainer,
    { orderId, seenStart, seenState }: AskedMove,
    states: readonly OrderState[],
): Promise<MovableOrder> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const [record, [booking]] = await Promise.all([
        readRecord(orders, orderId),
        scope
            .resolve<PickupService>(PICKUP_MODULE)
            .listPickupBookings(
                { order_id: orderId, state: BookingState.Active },
                { take: 1 },
            ),
    ]);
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
    { actor, channel, kind }: MovedBy,
): Promise<StepResponse<MovedOrder, BookedPlace>> {
    const { order_id: orderId } = record;
    const [pickup, hours, taxDayBefore] = await Promise.all([
        readSettings(SettingGroup.Pickup, { fresh: true }),
        readSettings(SettingGroup.Hours, { fresh: true }),
        readTaxDayOfOrder(scope, orderId),
    ]);
    const { day, ends_at, id, last_move, over_limit, person, starts_at } =
        booking;
    const moved = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .move(scope, {
            ...request,
            hours,
            note: {
                channel,
                id: generateEntityId(undefined, 'move'),
                kind,
                person: idOfActor(actor),
                taxDayBefore,
            },
            orderId,
            pickup,
        });
    return new StepResponse(
        {
            full: moved.over_limit,
            newStart: moved.starts_at.toISOString(),
            oldStart: starts_at.toISOString(),
        },
        { day, ends_at, id, last_move, over_limit, person, starts_at },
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
