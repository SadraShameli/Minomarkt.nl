import type { MedusaContainer } from '@medusajs/framework/types';
import { BookingState, type OrderState } from '@minomarkt/shared/values/order';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { addMinutes } from 'date-fns';

import type { OrderRow } from '../../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import { PICKUP_MODULE } from '../../../modules/pickup/index.ts';
import type { Booking, PickupService } from '../../../modules/pickup/service.ts';
import { LOG_DETAILS } from '../../../modules/staff/access/log-details.ts';
import { STAFF_MODULE } from '../../../modules/staff/index.ts';
import type { StaffService } from '../../../modules/staff/service.ts';

export interface BookedOrder {
    readonly booking: Booking;
    readonly record: OrderRow;
}

interface WantedOrders {
    readonly ends_at?: object;
    readonly order_id?: string;
    readonly starts_at?: object;
}

export async function readBookedOrders(
    scope: MedusaContainer,
    wanted: WantedOrders,
    states: readonly OrderState[],
): Promise<BookedOrder[]> {
    const bookings = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupBookings({
            order_id: { $ne: null },
            ...wanted,
            state: BookingState.Active,
        });
    const byOrder = new Map(
        bookings.flatMap((booking) =>
            booking.order_id === null
                ? []
                : [[booking.order_id, booking] as const],
        ),
    );
    if (byOrder.size === 0) {
        return [];
    }
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({
            order_id: [...byOrder.keys()],
            state: [...states],
        });
    return records.flatMap((record) => {
        const booking = byOrder.get(record.order_id);
        return booking ? [{ booking, record }] : [];
    });
}

export async function readMovesAhead(
    scope: MedusaContainer,
    orders: readonly BookedOrder[],
    minutes: number,
): Promise<ReadonlyMap<string | null, string>> {
    if (orders.length === 0) {
        return new Map();
    }
    const moves = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listActionLogs(
            {
                action: StaffAction.OrderMove,
                result: ActionResult.Done,
                subject: orders.map(({ record }) => record.order_id),
            },
            { order: { time: 'ASC', id: 'ASC' } },
        );
    return new Map(
        moves.flatMap(({ details, id, subject, time }) => {
            const { newStart } = LOG_DETAILS[StaffAction.OrderMove].parse(
                details,
            );
            return newStart !== undefined &&
                new Date(newStart) > addMinutes(time, minutes)
                ? [[subject, id] as const]
                : [];
        }),
    );
}
