import type { PresentState } from '@minomarkt/emails';
import type { MedusaContainer } from '@medusajs/framework/types';
import { BookingState } from '@minomarkt/shared/values/order';

import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PICKUP_MODULE } from '../../modules/pickup/index.ts';
import type { PickupService } from '../../modules/pickup/service.ts';
import { type Subject, SubjectType } from './person-message.ts';

export async function readPresent(
    scope: MedusaContainer,
    { id, type }: Subject,
): Promise<PresentState> {
    const now = new Date();
    if (type !== SubjectType.Order) {
        return { now, order: null };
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
    };
}
