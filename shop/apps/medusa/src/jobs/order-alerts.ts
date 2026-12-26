import type { MedusaContainer } from '@medusajs/framework/types';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { addMinutes, differenceInMilliseconds, subHours } from 'date-fns';

import { doEach, doTogether } from '../lib/do-each.ts';
import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { chosenTimeOf } from '../modules/pickup/times.ts';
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
import {
    type BookedOrder,
    readBookedOrders,
    readMovesAhead,
} from '../workflows/orders/read/booked-orders.ts';
import {
    moneyForStaff,
    readMoneyRows,
} from '../workflows/staff-orders/read/order-money.ts';
import { repairCards } from '../workflows/telegram/repair-cards.ts';

const MINUTE = 60_000;
const MINUTES_BEFORE_PICKUP = 60;
const HOURS_OVERDUE = 24;

const TO_MAKE: readonly OrderState[] = [
    OrderState.Received,
    OrderState.Preparing,
];
const NOT_PICKED_UP: readonly OrderState[] = [...TO_MAKE, OrderState.Ready];

function minutesBetween(from: Date, until: Date): number {
    const minutes = differenceInMilliseconds(until, from) / MINUTE;
    return Math.max(1, Math.round(minutes));
}

function alertOf(
    kind: typeof AlertKind.OrderDue | typeof AlertKind.OrderOverdue,
    { booking, record }: BookedOrder,
    toCollectCents: number,
    minutes: number,
    event?: string,
): AlertInput {
    return {
        kind,
        subject: {
            ...(event === undefined ? {} : { event }),
            id: record.order_id,
            type: SubjectType.Order,
        },
        values: {
            minutes,
            number: String(record.visible_number),
            orderId: record.order_id,
            pickup: chosenTimeOf({
                endsAt: booking.ends_at,
                startsAt: booking.starts_at,
            }),
            state: record.state,
            toCollectCents,
        },
    };
}

async function readToCollect(
    scope: MedusaContainer,
    orders: readonly BookedOrder[],
): Promise<(order: BookedOrder) => number> {
    const moneyOf = await readMoneyRows(
        scope,
        orders.map(({ record }) => record.order_id),
    );
    return ({ record }) =>
        moneyForStaff(record.state, moneyOf(record.order_id)).toCollectCents;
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
    const moves = await readMovesAhead(
        scope,
        orders,
        MINUTES_BEFORE_PICKUP,
    );
    const toCollect = await readToCollect(scope, orders);
    return orders.map((order) =>
        alertOf(
            AlertKind.OrderDue,
            order,
            toCollect(order),
            minutesBetween(now, order.booking.starts_at),
            moves.get(order.record.order_id),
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
    const toCollect = await readToCollect(scope, orders);
    return orders.map((order) =>
        alertOf(
            AlertKind.OrderOverdue,
            order,
            toCollect(order),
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

export async function findOrderAlerts(
    scope: MedusaContainer,
): Promise<AlertInput[]> {
    const now = new Date();
    const found = await Promise.all([
        findDue(scope, now),
        findOverdue(scope, now),
    ]);
    return withoutRaised(scope, found.flat());
}

async function raiseOrderAlerts(scope: MedusaContainer): Promise<number> {
    return doEach(await findOrderAlerts(scope), (input) =>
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

export function watchOrders(scope: MedusaContainer): Promise<JobResult> {
    return doTogether({
        alerts: () => raiseOrderAlerts(scope),
        cards: () => repairEveryCard(scope),
        messages: () => takeLeftOpen(scope),
    });
}

const orderAlerts = defineJob({
    name: 'order-alerts',
    times: '*/2 * * * *',
    work: watchOrders,
});

export default orderAlerts;

export const config = orderAlerts.config;
