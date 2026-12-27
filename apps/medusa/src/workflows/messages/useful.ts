import type { MedusaContainer } from '@medusajs/framework/types';
import type { PresentState } from '@minomarkt/emails';
import { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import { BookingState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';
import { chosenTimeOf } from '~/modules/pickup/times';

import { type Subject, SubjectType } from './person-message';

const WithPickup = z.looseObject({ pickup: z.nullable(ChosenTime) });
const WithOrder = z.looseObject({ order: WithPickup });

export interface Present extends PresentState {
    readonly pickup: ChosenTime | null;
}

export function withPresentPickup(
    values: unknown,
    { pickup }: Pick<Present, 'pickup'>,
): unknown {
    if (pickup === null) {
        return values;
    }
    const own = WithPickup.safeParse(values);
    if (own.success) {
        return { ...own.data, pickup };
    }
    const about = WithOrder.safeParse(values);
    return about.success
        ? { ...about.data, order: { ...about.data.order, pickup } }
        : values;
}

export async function readPresent(
    scope: MedusaContainer,
    { id, type }: Subject,
): Promise<Present> {
    const now = new Date();
    if (type !== SubjectType.Order) {
        return { now, order: null, pickup: null };
    }
    const [[record], [booking]] = await Promise.all([
        scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderRecords({ order_id: id }, { take: 1 }),
        scope
            .resolve<PickupService>(PICKUP_MODULE)
            .listPickupBookings(
                { order_id: id, state: BookingState.Active },
                { take: 1 },
            ),
    ]);
    return {
        now,
        order: record
            ? {
                  pickupStartsAt: booking?.starts_at ?? null,
                  state: record.state,
              }
            : null,
        pickup: booking
            ? chosenTimeOf({
                  endsAt: booking.ends_at,
                  startsAt: booking.starts_at,
              })
            : null,
    };
}
