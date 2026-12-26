import type { MedusaContainer } from '@medusajs/framework/types';
import { dayOf } from '@minomarkt/shared/dates';
import { type Day, Moment } from '@minomarkt/shared/shapes/basics';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import {
    MessageKind,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { BookingState, OrderState } from '@minomarkt/shared/values/order';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import { PICKUP_MODULE } from '../../../modules/pickup/index.ts';
import type { PickupService } from '../../../modules/pickup/service.ts';
import { STAFF_MODULE } from '../../../modules/staff/index.ts';
import type { StaffService } from '../../../modules/staff/service.ts';
import { SYSTEM_MODULE } from '../../../modules/system/index.ts';
import type { SystemService } from '../../../modules/system/service.ts';
import { subjectText, SubjectType } from '../../messages/person-message.ts';
import { readInShort } from './order-in-short.ts';

export interface OrderToTell {
    readonly isMoved: boolean;
    readonly isTold: boolean;
    readonly order: OrderInShort;
}

export interface DayMove {
    readonly movedAt: Date;
    readonly newDay: Day;
    readonly oldDay: Day;
    readonly orderId: string;
}

export interface Told {
    readonly at: Date;
    readonly kind: MessageKind | null;
    readonly orderId: string;
}

interface Affected {
    readonly changedAt: Date;
    readonly isMoved: boolean;
    readonly orderId: string;
}

const TO_COLLECT: readonly OrderState[] = [
    OrderState.WaitingForPayment,
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
];

const ABOUT_THE_NEW_TIME: readonly MessageKind[] = [
    MessageKind.OrderDelayedSms,
    MessageKind.OrderDetails,
    MessageKind.OrderReminder,
];

const NOTES_TO_CUSTOMER: readonly MessageKind[] = [
    MessageKind.OrderNote,
    MessageKind.OrderNoteSms,
];

const MoveDetails = z.object({ newStart: Moment, oldStart: Moment });

const Kind = z.enum(MessageKind);

export function affectedOrders(
    day: Day,
    closedAt: Date,
    booked: readonly string[],
    moves: readonly DayMove[],
): Affected[] {
    const lastMove = new Map(
        moves
            .toSorted((one, other) => +one.movedAt - +other.movedAt)
            .map((move) => [move.orderId, move.movedAt]),
    );
    const onDay = new Set(booked);
    const leftDay = new Set(
        moves
            .filter(
                ({ movedAt, newDay, oldDay, orderId }) =>
                    oldDay === day &&
                    newDay !== day &&
                    movedAt > closedAt &&
                    !onDay.has(orderId),
            )
            .map(({ orderId }) => orderId),
    );
    return [
        ...[...onDay].map((orderId) => ({
            changedAt: closedAt,
            isMoved: false,
            orderId,
        })),
        ...[...leftDay].map((orderId) => ({
            changedAt: lastMove.get(orderId) ?? closedAt,
            isMoved: true,
            orderId,
        })),
    ];
}

export function isTold(
    { changedAt, isMoved, orderId }: Affected,
    told: readonly Told[],
): boolean {
    return told.some(
        ({ at, kind, orderId: about }) =>
            about === orderId &&
            at > changedAt &&
            (kind === null ||
                NOTES_TO_CUSTOMER.includes(kind) ||
                (isMoved && ABOUT_THE_NEW_TIME.includes(kind))),
    );
}

async function readMoves(
    scope: MedusaContainer,
    closedAt: Date,
): Promise<DayMove[]> {
    const rows = await scope.resolve<StaffService>(STAFF_MODULE).listActionLogs(
        {
            action: StaffAction.OrderMove,
            result: ActionResult.Done,
            time: { $gt: closedAt },
        },
        { select: ['id', 'details', 'subject', 'time'] },
    );
    return rows.flatMap(({ details, subject, time }) => {
        const move = MoveDetails.safeParse(details);
        return move.success && subject !== null
            ? [
                  {
                      movedAt: time,
                      newDay: dayOf(new Date(move.data.newStart)),
                      oldDay: dayOf(new Date(move.data.oldStart)),
                      orderId: subject,
                  },
              ]
            : [];
    });
}

async function readTold(
    scope: MedusaContainer,
    orderIds: readonly string[],
    closedAt: Date,
): Promise<Told[]> {
    const bySubject = new Map(
        orderIds.map((id) => [
            subjectText({ id, type: SubjectType.Order }),
            id,
        ]),
    );
    const [messages, notes] = await Promise.all([
        scope.resolve<SystemService>(SYSTEM_MODULE).listMessages(
            {
                kind: [...ABOUT_THE_NEW_TIME, ...NOTES_TO_CUSTOMER],
                place: null,
                sent_at: { $gt: closedAt },
                state: MessageState.Sent,
                subject: [...bySubject.keys()],
            },
            { select: ['id', 'kind', 'sent_at', 'subject'] },
        ),
        scope.resolve<OrdersService>(ORDERS_MODULE).listOrderNotes(
            {
                created_at: { $gt: closedAt },
                from_customer: false,
                order_id: [...orderIds],
                person: { $ne: null },
            },
            { select: ['id', 'created_at', 'order_id'] },
        ),
    ]);
    return [
        ...messages.flatMap(({ kind, sent_at, subject }) => {
            const orderId = bySubject.get(subject);
            return orderId === undefined || sent_at === null
                ? []
                : [{ at: sent_at, kind: Kind.parse(kind), orderId }];
        }),
        ...notes.map((note) => ({
            at: note.created_at,
            kind: null,
            orderId: note.order_id,
        })),
    ];
}

export async function readBookedOn(
    scope: MedusaContainer,
    day: Day,
): Promise<string[]> {
    const bookings = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupBookings(
            { day, order_id: { $ne: null }, state: BookingState.Active },
            { order: { starts_at: 'ASC', id: 'ASC' } },
        );
    return bookings.flatMap(({ order_id }) => order_id ?? []);
}

export async function readShortToCollect(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<OrderInShort[]> {
    if (orderIds.length === 0) {
        return [];
    }
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({
            order_id: [...orderIds],
            state: [...TO_COLLECT],
        });
    const places = new Map(orderIds.map((id, place) => [id, place]));
    return readInShort(
        scope,
        records.toSorted(
            (one, other) =>
                (places.get(one.order_id) ?? 0) -
                (places.get(other.order_id) ?? 0),
        ),
    );
}

export async function readToTell(
    scope: MedusaContainer,
    day: Day,
): Promise<OrderToTell[]> {
    const [closing] = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupDays({ closed: true, day }, { take: 1 });
    if (!closing) {
        return [];
    }
    const closedAt = closing.updated_at;
    const affected = affectedOrders(
        day,
        closedAt,
        await readBookedOn(scope, day),
        await readMoves(scope, closedAt),
    );
    const orderIds = affected.map(({ orderId }) => orderId);
    const [orders, told] = await Promise.all([
        readShortToCollect(scope, orderIds),
        readTold(scope, orderIds, closedAt),
    ]);
    const byId = new Map(orders.map((order) => [order.id, order]));
    return affected.flatMap((one) => {
        const order = byId.get(one.orderId);
        const isDone = isTold(one, told);
        return order === undefined || (one.isMoved && isDone)
            ? []
            : [{ isMoved: one.isMoved, isTold: isDone, order }];
    });
}
