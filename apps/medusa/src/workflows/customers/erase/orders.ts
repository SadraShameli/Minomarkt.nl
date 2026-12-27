import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { PAY_METHOD_NAMES } from '@minomarkt/emails/lib/names';
import { amountText } from '@minomarkt/shared/amounts';
import { dayText } from '@minomarkt/shared/format';
import { isolated } from '@minomarkt/shared/isolated';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import type { Locale } from '@minomarkt/shared/values/locale';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';

import { mapInGroups } from '~/lib/do-each';
import { readOrder } from '~/workflows/staff-orders/read/read-order';

import {
    done,
    ERASED_FIRST_NAME,
    ERASED_LAST_NAME,
    type ExportedRecord,
    type ExportWords,
    lines,
    momentText,
    part,
    type PersonSource,
    PersonSourceName,
} from './source';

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
                metadata: null,
            });
        });
}

function pickupIn({ day, end, start }: ChosenTime, locale: Locale): string {
    return `${dayText(day, locale)} · ${isolated(`${start}–${end}`, locale)}`;
}

function wayText(
    { method, way }: Pick<OrderForStaff, 'method' | 'way'>,
    { t }: ExportWords,
): string {
    if (way === WayToPay.Cash || method === null) {
        return t('file.ways.cash');
    }
    return method === PayMethod.CreditCard
        ? t('file.ways.creditcard')
        : PAY_METHOD_NAMES[method];
}

function exportOrder(order: OrderForStaff, words: ExportWords): ExportedRecord {
    const { locale, t } = words;
    const { amounts, collector, contact, pickup } = order;
    return {
        lines: lines(words, {
            ordered: momentText(words, order.placedAt),
            state: t(`file.states.${order.state}`),
            name: `${contact.firstName} ${contact.lastName}`.trim(),
            email: contact.email,
            phone: contact.phone,
            pickup: pickup && pickupIn(pickup, locale),
            pickedUpOn: momentText(words, order.pickedUpAt),
            collector: collector?.name,
            collectorPhone: collector?.phone,
            paying: wayText(order, words),
            total: amountText(amounts.total.netCents, { locale }),
            paid: amountText(order.paidCents, { locale }),
            order: order.lines
                .map(({ name, pieces }) => `${pieces} x ${name}`)
                .join(', '),
            payments: order.payments
                .map(({ amountCents, startedAt, state }) =>
                    [
                        momentText(words, startedAt),
                        amountText(amountCents, { locale }),
                        state,
                    ].join(' '),
                )
                .join('; '),
            refunds: order.refunds
                .map(({ amountCents, at, reason }) =>
                    [
                        momentText(words, at),
                        amountText(amountCents, { locale }),
                        reason,
                    ]
                        .filter(Boolean)
                        .join(' '),
                )
                .join('; '),
            notes: order.notes.map(({ text }) => text).join('\n'),
        }),
        title: t('file.titles.order', { number: order.number }),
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
    export: async (scope, { orderIds }, words) => {
        const records = await mapInGroups(
            orderIds,
            EXPORTS_AT_ONCE,
            async (id) => exportOrder(await readOrder(scope, id), words),
        );
        return part(words.t('file.titles.orders'), records);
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
