import type { MedusaContainer } from '@medusajs/framework/types';
import { dayOf } from '@minomarkt/shared/dates';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    OrderSource,
    OrderState,
    PaymentOutcome,
    type PayMethod,
    WayToPay,
} from '@minomarkt/shared/values/order';

import { LEDGER_MODULE } from '~/modules/ledger/index';
import type { LedgerService } from '~/modules/ledger/service';
import type { OrderRow } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { subjectText, SubjectType } from '~/workflows/messages/person-message';
import { AlertPlace } from '~/workflows/messages/raise-alert';
import { bookingOfNow } from '~/workflows/staff-orders/read/order-facts';
import type { MoneyToCount } from '~/workflows/staff-orders/read/order-money';

import { isIn, momentsOf, monthsOf, type Period } from './period.ts';
import { ReportDate } from './standard/choices.ts';

const ORDERS_AT_ONCE = 500;
const OLDEST_FIRST = { placed_at: 'ASC', id: 'ASC' } as const;

const MAYBE_NEVER_RECEIVED: ReadonlySet<OrderState> = new Set([
    OrderState.WaitingForPayment,
    OrderState.PaymentExpired,
    OrderState.CancelRequested,
    OrderState.Cancelled,
]);

export { ReportDate } from './standard/choices.ts';

export const OtherWay = {
    Cash: WayToPay.Cash,
    Nothing: 'nothing',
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

const FIGURE_COLUMNS = [
    'id',
    'order_id',
    'origin',
    'placed_at',
    'received_at',
    'state',
    'visible_number',
    'way_to_pay',
] as const satisfies readonly (keyof OrderRow)[];

export type FigureRecord = Pick<OrderRow, (typeof FIGURE_COLUMNS)[number]>;

export interface ReportOrder<Row extends FigureRecord = OrderRow> {
    readonly hasNote: boolean;
    readonly origin: OrderSource;
    readonly pickup: PickupOfOrder | null;
    readonly record: Row;
}

type ReadRecords<Row> = (orderIds: string[]) => Promise<Row[]>;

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
    period: Period,
): Promise<string[]> {
    const { from, until } = momentsOf(period);
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { placed_at: { $gte: from, $lt: until } },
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

async function readMonthsWithOrders(scope: MedusaContainer): Promise<Period[]> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const end = (direction: 'ASC' | 'DESC') =>
        orders.listOrderRecords(
            {},
            {
                order: { placed_at: direction },
                select: ['id', 'placed_at'],
                take: 1,
            },
        );
    const [[first], [last]] = await Promise.all([end('ASC'), end('DESC')]);
    return first && last
        ? monthsOf({ from: dayOf(first.placed_at), to: dayOf(last.placed_at) })
        : [];
}

async function* readIdsInParts(
    scope: MedusaContainer,
    { date, period }: OrderQuestion,
): AsyncGenerator<string[]> {
    if (date === ReportDate.BookedDay) {
        yield await readIdsByBooking(scope, period);
    } else if (period === null) {
        for (const month of await readMonthsWithOrders(scope)) {
            yield await readIdsByRecord(scope, month);
        }
    } else {
        yield await (date === ReportDate.PickupDay
            ? readIdsByPickup(scope, period)
            : readIdsByRecord(scope, period));
    }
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

async function readTurn<Row extends FigureRecord>(
    scope: MedusaContainer,
    orderIds: string[],
    { date, period, placedBefore }: OrderQuestion,
    readRecords: ReadRecords<Row>,
): Promise<ReportOrder<Row>[]> {
    const [records, pickupOf, noted] = await Promise.all([
        readRecords(orderIds),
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
                !MAYBE_NEVER_RECEIVED.has(record.state) ||
                date === ReportDate.BookedDay;
            const isInTime =
                placedBefore === null || record.placed_at < placedBefore;
            return isAsked && isReceived && isInTime;
        });
}

async function* readTurns<Row extends FigureRecord>(
    scope: MedusaContainer,
    question: OrderQuestion,
    readRecords: ReadRecords<Row>,
): AsyncGenerator<ReportOrder<Row>[]> {
    for await (const orderIds of readIdsInParts(scope, question)) {
        for (let start = 0; start < orderIds.length; start += ORDERS_AT_ONCE) {
            yield await readTurn(
                scope,
                orderIds.slice(start, start + ORDERS_AT_ONCE),
                question,
                readRecords,
            );
        }
    }
}

export function readReportOrders(
    scope: MedusaContainer,
    question: OrderQuestion,
): AsyncGenerator<ReportOrder[]> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    return readTurns(scope, question, (orderIds) =>
        orders.listOrderRecords(
            { order_id: orderIds },
            { order: OLDEST_FIRST },
        ),
    );
}

export function readOrdersToCount(
    scope: MedusaContainer,
    question: OrderQuestion,
): AsyncGenerator<ReportOrder<FigureRecord>[]> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    return readTurns<FigureRecord>(scope, question, (orderIds) =>
        orders.listOrderRecords(
            { order_id: orderIds },
            { order: OLDEST_FIRST, select: [...FIGURE_COLUMNS] },
        ),
    );
}

export function wayPaid(
    { way_to_pay }: Pick<OrderRow, 'way_to_pay'>,
    { cash, online }: Pick<MoneyToCount, 'cash' | 'online'>,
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
        (way_to_pay === WayToPay.Cash ? OtherWay.Cash : OtherWay.Nothing)
    );
}
