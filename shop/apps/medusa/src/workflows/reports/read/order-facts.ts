import type { MedusaContainer } from '@medusajs/framework/types';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    OrderSource,
    OrderState,
    PaymentOutcome,
    type PayMethod,
    WayToPay,
} from '@minomarkt/shared/values/order';

import { LEDGER_MODULE } from '../../../modules/ledger/index.ts';
import type { LedgerService } from '../../../modules/ledger/service.ts';
import type { OrderRow } from '../../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import { PICKUP_MODULE } from '../../../modules/pickup/index.ts';
import type { PickupService } from '../../../modules/pickup/service.ts';
import { SYSTEM_MODULE } from '../../../modules/system/index.ts';
import type { SystemService } from '../../../modules/system/service.ts';
import { SubjectType, subjectText } from '../../messages/person-message.ts';
import { AlertPlace } from '../../messages/raise-alert.ts';
import { bookingOfNow } from '../../staff-orders/read/order-facts.ts';
import type { MoneyRows } from '../../staff-orders/read/order-money.ts';
import { isIn, momentsOf, type Period } from './period.ts';

const ORDERS_AT_ONCE = 500;

const MAYBE_NEVER_RECEIVED: readonly OrderState[] = [
    OrderState.WaitingForPayment,
    OrderState.PaymentExpired,
    OrderState.CancelRequested,
    OrderState.Cancelled,
];

export const ReportDate = {
    PickupDay: 'pickup_day',
    OrderDay: 'order_day',
    BookedDay: 'booked_day',
} as const;

export type ReportDate = (typeof ReportDate)[keyof typeof ReportDate];

export const OtherWay = {
    Cash: WayToPay.Cash,
    Other: 'other',
} as const;

export type WayPaid = PayMethod | (typeof OtherWay)[keyof typeof OtherWay];

export interface OrderQuestion {
    readonly date: ReportDate;
    readonly period: Period | null;
    readonly placedBefore: Date | null;
}

export interface PickupOfOrder {
    readonly day: Day;
    readonly startsAt: Date;
    readonly endsAt: Date;
}

export interface ReportOrder {
    readonly hasNote: boolean;
    readonly origin: OrderSource;
    readonly pickup: PickupOfOrder | null;
    readonly record: OrderRow;
}

function unique(ids: readonly (string | null)[]): string[] {
    return [...new Set(ids.filter((id) => id !== null))];
}

async function readIdsByPickup(
    scope: MedusaContainer,
    { from, to }: Period,
): Promise<string[]> {
    const bookings = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupBookings(
            { day: { $gte: from, $lte: to }, order_id: { $ne: null } },
            { select: ['id', 'order_id'] },
        );
    return unique(bookings.map(({ order_id }) => order_id));
}

async function readIdsByRecord(
    scope: MedusaContainer,
    period: Period | null,
): Promise<string[]> {
    const placed = period === null ? null : momentsOf(period);
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            placed === null
                ? {}
                : { placed_at: { $gte: placed.from, $lt: placed.until } },
            { select: ['id', 'order_id'] },
        );
    return records.map(({ order_id }) => order_id);
}

async function readIdsByBooking(
    scope: MedusaContainer,
    period: Period | null,
): Promise<string[]> {
    const rows = await scope
        .resolve<LedgerService>(LEDGER_MODULE)
        .listAmountRows(
            period === null
                ? {}
                : { booked_on: { $gte: period.from, $lte: period.to } },
            { select: ['id', 'order_id'] },
        );
    return unique(rows.map(({ order_id }) => order_id));
}

function readIds(
    scope: MedusaContainer,
    { date, period }: OrderQuestion,
): Promise<string[]> {
    if (date === ReportDate.BookedDay) {
        return readIdsByBooking(scope, period);
    }
    return date === ReportDate.PickupDay && period !== null
        ? readIdsByPickup(scope, period)
        : readIdsByRecord(scope, period);
}

async function readPickups(
    scope: MedusaContainer,
    orderIds: string[],
): Promise<(orderId: string) => PickupOfOrder | null> {
    const bookings = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupBookings(
            { order_id: orderIds },
            { order: { created_at: 'DESC', id: 'DESC' } },
        );
    const newestFirst = Map.groupBy(bookings, ({ order_id }) => order_id);
    return (orderId) => {
        const booking = bookingOfNow(newestFirst.get(orderId) ?? []);
        return (
            booking && {
                day: booking.day,
                startsAt: booking.starts_at,
                endsAt: booking.ends_at,
            }
        );
    };
}

async function readNoted(
    scope: MedusaContainer,
    orderIds: string[],
): Promise<ReadonlySet<string>> {
    const notes = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderNotes(
            { order_id: orderIds },
            { select: ['id', 'order_id', 'person', 'from_customer'] },
        );
    const isWritten = (note: (typeof notes)[number]): boolean =>
        note.from_customer || note.person !== null;
    const bySystem = unique(
        notes
            .filter((note) => !isWritten(note))
            .map(({ order_id }) => order_id),
    );
    const subjects = new Map(
        bySystem.map((id) => [
            subjectText({ id, type: SubjectType.Order }),
            id,
        ]),
    );
    const alerts =
        subjects.size === 0
            ? []
            : await scope.resolve<SystemService>(SYSTEM_MODULE).listMessages(
                  {
                      kind: AlertKind.WelcomeTwice,
                      place: AlertPlace.Dashboard,
                      subject: [...subjects.keys()],
                  },
                  { select: ['id', 'subject'] },
              );
    return new Set([
        ...notes.filter(isWritten).map(({ order_id }) => order_id),
        ...alerts.flatMap(({ subject }) => subjects.get(subject) ?? []),
    ]);
}

async function readTurn(
    scope: MedusaContainer,
    orderIds: string[],
    { date, period, placedBefore }: OrderQuestion,
): Promise<ReportOrder[]> {
    const [records, pickupOf, noted] = await Promise.all([
        scope.resolve<OrdersService>(ORDERS_MODULE).listOrderRecords(
            { order_id: orderIds },
            { order: { placed_at: 'ASC', id: 'ASC' } },
        ),
        readPickups(scope, orderIds),
        readNoted(scope, orderIds),
    ]);
    return records
        .map((record) => ({
            hasNote: noted.has(record.order_id),
            origin: record.origin ?? OrderSource.Unknown,
            pickup: pickupOf(record.order_id),
            record,
        }))
        .filter(({ pickup, record }) => {
            const isAsked =
                date !== ReportDate.PickupDay ||
                period === null ||
                (pickup !== null && isIn(pickup.day, period));
            const isReceived =
                record.received_at !== null ||
                !MAYBE_NEVER_RECEIVED.includes(record.state) ||
                date === ReportDate.BookedDay;
            const isInTime =
                placedBefore === null || record.placed_at < placedBefore;
            return isAsked && isReceived && isInTime;
        });
}

export async function* readReportOrders(
    scope: MedusaContainer,
    question: OrderQuestion,
): AsyncGenerator<ReportOrder[]> {
    const orderIds = await readIds(scope, question);
    for (let start = 0; start < orderIds.length; start += ORDERS_AT_ONCE) {
        yield await readTurn(
            scope,
            orderIds.slice(start, start + ORDERS_AT_ONCE),
            question,
        );
    }
}

export function wayPaid(
    { way_to_pay }: Pick<OrderRow, 'way_to_pay'>,
    { cash, online }: Pick<MoneyRows, 'cash' | 'online'>,
): WayPaid {
    const paid = [
        ...online
            .filter(({ outcome }) => outcome === PaymentOutcome.Booked)
            .map(({ made_at, method, paid_at }) => ({
                at: (paid_at ?? made_at)?.getTime() ?? 0,
                way: method ?? OtherWay.Other,
            })),
        ...cash
            .filter(({ taken_back_at }) => taken_back_at === null)
            .map(({ received_at }) => ({
                at: received_at.getTime(),
                way: OtherWay.Cash,
            })),
    ].toSorted((one, other) => one.at - other.at);
    return (
        paid[0]?.way ??
        (way_to_pay === WayToPay.Cash ? OtherWay.Cash : OtherWay.Other)
    );
}
