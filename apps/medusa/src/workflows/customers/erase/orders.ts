import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { pickupText } from '@minomarkt/emails/lib/dutch';
import {
    ORDER_STATE_NAMES,
    PAY_METHOD_NAMES,
} from '@minomarkt/emails/lib/names';
import { amountText } from '@minomarkt/shared/amounts';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { WayToPay } from '@minomarkt/shared/values/order';

import { mapInGroups } from '~/lib/do-each';
import { readOrder } from '~/workflows/staff-orders/read/read-order';

import {
    done,
    ERASED_FIRST_NAME,
    ERASED_LAST_NAME,
    type ExportedRecord,
    lines,
    momentText,
    part,
    type PersonSource,
    PersonSourceName,
} from './source.ts';

const ORDERS_AT_ONCE = 100;
const EXPORTS_AT_ONCE = 3;

const NO_CONTACT = {
    address_1: null,
    address_2: null,
    city: null,
    company: null,
    first_name: ERASED_FIRST_NAME,
    last_name: ERASED_LAST_NAME,
    metadata: null,
    phone: null,
    postal_code: null,
    province: null,
} as const;

const NO_CUSTOMER = { customer_id: null } as const;

const ONLY_OLD_NUMBER = `case when "metadata" -> 'old_id' is not null
    then jsonb_build_object('old_id', "metadata" -> 'old_id') end`;

async function eraseContacts(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<void> {
    await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .transaction(async (database) => {
            const orders = () => database('order').whereIn('id', orderIds);
            const carts = () =>
                database('cart').whereIn(
                    'id',
                    database('order_cart')
                        .select('cart_id')
                        .whereIn('order_id', orderIds),
                );
            const collections = () =>
                database('order_payment_collection')
                    .select('payment_collection_id')
                    .whereIn('order_id', orderIds);
            for (const [addresses, owners] of [
                ['order_address', orders],
                ['cart_address', carts],
            ] as const) {
                for (const side of [
                    'shipping_address_id',
                    'billing_address_id',
                ]) {
                    await database(addresses)
                        .whereIn('id', owners().select(side))
                        .update({ ...NO_CONTACT, ...NO_CUSTOMER });
                }
            }
            await database('fulfillment_address')
                .whereIn(
                    'id',
                    database('fulfillment')
                        .select('delivery_address_id')
                        .whereIn(
                            'id',
                            database('order_fulfillment')
                                .select('fulfillment_id')
                                .whereIn('order_id', orderIds),
                        ),
                )
                .update(NO_CONTACT);
            await database('payment_session')
                .whereIn('payment_collection_id', collections())
                .update({ context: null });
            await database('refund')
                .whereIn(
                    'payment_id',
                    database('payment')
                        .select('id')
                        .whereIn('payment_collection_id', collections()),
                )
                .update({ note: null });
            await database('order_change')
                .whereIn('order_id', orderIds)
                .update({
                    declined_reason: null,
                    description: null,
                    internal_note: null,
                    metadata: null,
                });
            await database('order_change_action')
                .whereIn('order_id', orderIds)
                .where('action', 'UPDATE_ORDER_PROPERTIES')
                .update({ details: '{}', internal_note: null });
            await carts().update({
                ...NO_CUSTOMER,
                email: null,
                metadata: null,
            });
            await orders().update({
                ...NO_CUSTOMER,
                email: null,
                metadata: database.raw(ONLY_OLD_NUMBER),
            });
        });
}

function exportOrder(order: OrderForStaff): ExportedRecord {
    const { amounts, collector, contact, pickup } = order;
    return {
        lines: lines({
            Besteld: momentText(order.placedAt),
            Stand: ORDER_STATE_NAMES[order.state],
            Naam: `${contact.firstName} ${contact.lastName}`.trim(),
            'E-mailadres': contact.email,
            Telefoonnummer: contact.phone,
            Afhalen: pickup && pickupText(pickup),
            'Afgehaald op': momentText(order.pickedUpAt),
            'Andere afhaler': collector?.name,
            'Telefoonnummer van die afhaler': collector?.phone,
            Betalen:
                PAY_METHOD_NAMES[
                    order.way === WayToPay.Cash
                        ? WayToPay.Cash
                        : (order.method ?? WayToPay.Cash)
                ],
            Totaal: amountText(amounts.total.netCents),
            Betaald: amountText(order.paidCents),
            Bestelling: order.lines
                .map(({ name, pieces }) => `${pieces} x ${name}`)
                .join(', '),
            Betalingen: order.payments
                .map(({ amountCents, startedAt, state }) =>
                    [
                        momentText(startedAt),
                        amountText(amountCents),
                        state,
                    ].join(' '),
                )
                .join('; '),
            Terugbetalingen: order.refunds
                .map(({ amountCents, at, reason }) =>
                    [momentText(at), amountText(amountCents), reason]
                        .filter(Boolean)
                        .join(' '),
                )
                .join('; '),
            Notities: order.notes.map(({ text }) => text).join('\n'),
        }),
        title: `Bestelling ${order.number}`,
    };
}

export const orders: PersonSource = {
    erase: async (scope, { orderIds }) => {
        for (let start = 0; start < orderIds.length; start += ORDERS_AT_ONCE) {
            await eraseContacts(
                scope,
                orderIds.slice(start, start + ORDERS_AT_ONCE),
            );
        }
        return done(orderIds.length);
    },
    export: async (scope, { orderIds }) => {
        const records = await mapInGroups(
            orderIds,
            EXPORTS_AT_ONCE,
            async (id) => exportOrder(await readOrder(scope, id)),
        );
        return part('Bestellingen', records);
    },
    name: PersonSourceName.Orders,
    tables: [
        'fulfillment_address',
        'order',
        'order_address',
        'order_change',
        'order_change_action',
        'payment_session',
        'refund',
    ],
};
