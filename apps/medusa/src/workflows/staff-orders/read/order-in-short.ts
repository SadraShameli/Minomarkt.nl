import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import { AmountPart } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import type { OrderRow } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';
import { chosenTimeOf } from '~/modules/pickup/times';

import {
    bookingOfNow,
    type BookingRow,
    MedusaOrder,
    type NoteRow,
} from './order-facts.ts';
import { choicesOf } from './order-lines.ts';
import {
    methodOf,
    moneyForStaff,
    type MoneyRows,
    readMoneyRows,
} from './order-money.ts';

const OrderWithAddress = z.object({
    id: z.string(),
    shipping_address: MedusaOrder.shape.shipping_address,
});

export interface ShortFacts {
    readonly address: MedusaOrder['shipping_address'];
    readonly booking: BookingRow | null;
    readonly money: MoneyRows;
    readonly notes: readonly NoteRow[];
    readonly record: OrderRow;
}

function assembleShort({
    address,
    booking,
    money: rows,
    notes,
    record,
}: ShortFacts): OrderInShort {
    const money = moneyForStaff(record.state, rows);
    return {
        id: record.order_id,
        number: String(record.visible_number),
        state: record.state,
        payState: money.payState,
        way: record.way_to_pay,
        method: methodOf(record, rows),
        pickup:
            booking === null
                ? null
                : chosenTimeOf({
                      startsAt: booking.starts_at,
                      endsAt: booking.ends_at,
                  }),
        placedAt: record.placed_at.toISOString(),
        name: [address?.first_name, address?.last_name]
            .filter(Boolean)
            .join(' '),
        phone: address?.phone ?? '',
        dishes: rows.lines
            .filter(
                ({ amount, part }) => part === AmountPart.Goods && amount > 0,
            )
            .map((line) => ({
                name: line.name,
                pieces: line.amount,
                choices: choicesOf(line),
            })),
        customerNote: notes
            .filter(({ from_customer }) => from_customer)
            .map(({ text }) => text)
            .join('\n'),
        hasStaffNote: notes.some(({ from_customer }) => !from_customer),
        totalCents: rows.lines.reduce(
            (total, { net_cents }) => total + net_cents,
            0,
        ),
        toCollectCents: money.toCollectCents,
    };
}

export async function readInShort(
    scope: MedusaContainer,
    records: readonly OrderRow[],
): Promise<OrderInShort[]> {
    if (records.length === 0) {
        return [];
    }
    const orderIds = records.map((record) => record.order_id);
    const [moneyOf, { data }, allBookings, allNotes] = await Promise.all([
        readMoneyRows(scope, orderIds),
        scope.resolve(ContainerRegistrationKeys.QUERY).graph({
            entity: 'order',
            fields: [
                'id',
                'shipping_address.first_name',
                'shipping_address.last_name',
                'shipping_address.phone',
            ],
            filters: { id: orderIds },
        }),
        scope
            .resolve<PickupService>(PICKUP_MODULE)
            .listPickupBookings(
                { order_id: orderIds },
                { order: { created_at: 'DESC', id: 'DESC' } },
            ),
        scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderNotes(
                { order_id: orderIds },
                { order: { created_at: 'ASC', id: 'ASC' } },
            ),
    ]);
    const addresses = new Map(
        z
            .array(OrderWithAddress)
            .parse(data)
            .map(({ id, shipping_address }) => [id, shipping_address]),
    );
    const bookings = Map.groupBy(allBookings, (booking) => booking.order_id);
    const notes = Map.groupBy(allNotes, (note) => note.order_id);
    return records.map((record) =>
        assembleShort({
            address: addresses.get(record.order_id),
            booking: bookingOfNow(bookings.get(record.order_id) ?? []),
            money: moneyOf(record.order_id),
            notes: notes.get(record.order_id) ?? [],
            record,
        }),
    );
}
