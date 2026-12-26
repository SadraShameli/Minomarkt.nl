import type { MedusaContainer } from '@medusajs/framework/types';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { BookingState, OrderState } from '@minomarkt/shared/values/order';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { addMinutes, differenceInMilliseconds, subHours } from 'date-fns';

import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { ORDERS_MODULE } from '../modules/orders/index.ts';
import type { OrdersService } from '../modules/orders/service.ts';
import { PICKUP_MODULE } from '../modules/pickup/index.ts';
import type { Booking, PickupService } from '../modules/pickup/service.ts';
import { chosenTimeOf } from '../modules/pickup/times.ts';
import { LOG_DETAILS } from '../modules/staff/access/log-details.ts';
import { STAFF_MODULE } from '../modules/staff/index.ts';
import type { StaffService } from '../modules/staff/service.ts';
import { SYSTEM_MODULE } from '../modules/system/index.ts';
import type { SystemService } from '../modules/system/service.ts';
import { handleSaved, readLeftOpen } from '../telegram/updates.ts';
import { SubjectType } from '../workflows/messages/person-message.ts';
import {
    type AlertInput,
    alertKey,
    AlertPlace,
    raiseAlertAlone,
} from '../workflows/messages/raise-alert.ts';
import { repairCards } from '../workflows/telegram/repair-cards.ts';

const MINUTE = 60_000;
const MINUTES_BEFORE_PICKUP = 60;
const HOURS_OVERDUE = 24;

const TO_MAKE: readonly OrderState[] = [
    OrderState.Received,
    OrderState.Preparing,
];
const NOT_PICKED_UP: readonly OrderState[] = [...TO_MAKE, OrderState.Ready];

interface BookedOrder {
    readonly booking: Booking;
    readonly number: string;
    readonly orderId: string;
    readonly state: OrderState;
}

function minutesBetween(from: Date, until: Date): number {
    const minutes = differenceInMilliseconds(until, from) / MINUTE;
    return Math.max(1, Math.round(minutes));
}

async function readBookedOrders(
    scope: MedusaContainer,
    moment: object,
    states: readonly OrderState[],
): Promise<BookedOrder[]> {
    const bookings = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupBookings({
            ...moment,
            order_id: { $ne: null },
            state: BookingState.Active,
        });
    const byOrder = new Map(
        bookings.map((booking) => [booking.order_id, booking] as const),
    );
    if (byOrder.size === 0) {
        return [];
    }
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            {
                order_id: bookings.flatMap(({ order_id: orderId }) =>
                    orderId === null ? [] : [orderId],
                ),
                state: [...states],
            },
            { select: ['order_id', 'state', 'visible_number'] },
        );
    return records.flatMap((record) => {
        const booking = byOrder.get(record.order_id);
        return booking
            ? [
                  {
                      booking,
                      number: String(record.visible_number),
                      orderId: record.order_id,
                      state: record.state,
                  },
              ]
            : [];
    });
}

async function readMovesFarAhead(
    scope: MedusaContainer,
    orders: readonly BookedOrder[],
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
                subject: orders.map(({ orderId }) => orderId),
            },
            { order: { time: 'ASC', id: 'ASC' } },
        );
    return new Map(
        moves.flatMap(({ details, id, subject, time }) => {
            const { newStart } = LOG_DETAILS[StaffAction.OrderMove].parse(
                details,
            );
            return newStart !== undefined &&
                new Date(newStart) > addMinutes(time, MINUTES_BEFORE_PICKUP)
                ? [[subject, id] as const]
                : [];
        }),
    );
}

function alertOf(
    kind: typeof AlertKind.OrderDue | typeof AlertKind.OrderOverdue,
    { booking, number, orderId, state }: BookedOrder,
    minutes: number,
    event?: string,
): AlertInput {
    return {
        kind,
        subject: {
            ...(event === undefined ? {} : { event }),
            id: orderId,
            type: SubjectType.Order,
        },
        values: {
            minutes,
            number,
            orderId,
            pickup: chosenTimeOf({
                endsAt: booking.ends_at,
                startsAt: booking.starts_at,
            }),
            state,
        },
    };
}

async function findDue(
    scope: MedusaContainer,
    now: Date,
): Promise<AlertInput[]> {
    const orders = await readBookedOrders(
        scope,
        {
            starts_at: {
                $gt: now,
                $lte: addMinutes(now, MINUTES_BEFORE_PICKUP),
            },
        },
        TO_MAKE,
    );
    const moves = await readMovesFarAhead(scope, orders);
    return orders.map((order) =>
        alertOf(
            AlertKind.OrderDue,
            order,
            minutesBetween(now, order.booking.starts_at),
            moves.get(order.orderId),
        ),
    );
}

async function findOverdue(
    scope: MedusaContainer,
    now: Date,
): Promise<AlertInput[]> {
    const orders = await readBookedOrders(
        scope,
        { ends_at: { $gte: subHours(now, HOURS_OVERDUE), $lt: now } },
        NOT_PICKED_UP,
    );
    return orders.map((order) =>
        alertOf(
            AlertKind.OrderOverdue,
            order,
            minutesBetween(order.booking.ends_at, now),
            order.booking.starts_at.toISOString(),
        ),
    );
}

async function withoutRaised(
    scope: MedusaContainer,
    alerts: readonly AlertInput[],
): Promise<AlertInput[]> {
    if (alerts.length === 0) {
        return [];
    }
    const keyOf = ({ kind, subject }: AlertInput): string =>
        `${alertKey(kind, subject)}:${AlertPlace.Dashboard}`;
    const raised = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages({ key: alerts.map(keyOf) }, { select: ['key'] });
    const known = new Set(raised.map(({ key }) => key));
    return alerts.filter((alert) => !known.has(keyOf(alert)));
}

async function doEach<Item>(
    items: readonly Item[],
    work: (item: Item) => Promise<unknown>,
): Promise<number> {
    const faults: unknown[] = [];
    for (const item of items) {
        try {
            await work(item);
        } catch (fault) {
            faults.push(fault);
        }
    }
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Not every item was handled');
    }
    return items.length;
}

async function raiseOrderAlerts(scope: MedusaContainer): Promise<number> {
    const now = new Date();
    const found = await Promise.all([
        findDue(scope, now),
        findOverdue(scope, now),
    ]);
    return doEach(await withoutRaised(scope, found.flat()), (input) =>
        raiseAlertAlone(scope).run({ input }),
    );
}

async function takeLeftOpen(scope: MedusaContainer): Promise<number> {
    return doEach(await readLeftOpen(scope), (id) => handleSaved(scope, id));
}

async function repairEveryCard(
    scope: MedusaContainer,
): Promise<{ readonly failed: number; readonly orders: number }> {
    const { result } = await repairCards(scope).run();
    return result;
}

export async function watchOrders(
    scope: MedusaContainer,
): Promise<JobResult> {
    const [alerts, messages, cards] = await Promise.allSettled([
        raiseOrderAlerts(scope),
        takeLeftOpen(scope),
        repairEveryCard(scope),
    ]);
    const faults = [alerts, messages, cards].flatMap((part) =>
        part.status === 'rejected' ? [part.reason as unknown] : [],
    );
    if (
        alerts.status === 'rejected' ||
        messages.status === 'rejected' ||
        cards.status === 'rejected'
    ) {
        throw new AggregateError(faults, 'Not every part of the job was done');
    }
    return {
        alerts: alerts.value,
        cards: cards.value,
        messages: messages.value,
    };
}

const orderAlerts = defineJob({
    name: 'order-alerts',
    times: '*/2 * * * *',
    work: watchOrders,
});

export default orderAlerts;

export const config = orderAlerts.config;
