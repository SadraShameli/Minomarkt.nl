import type {
    FilterableOrderProps,
    MedusaContainer,
} from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    addDays,
    dayOf,
    momentOf,
    timeOf,
} from '@minomarkt/shared/dates';
import { cleanPhone } from '@minomarkt/shared/phone';
import { ClockTime, Day } from '@minomarkt/shared/shapes/basics';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import {
    AmountPart,
    OrderState,
    PayState,
} from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { personKeys } from '../../../lib/person-key.ts';
import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import { PICKUP_MODULE } from '../../../modules/pickup/index.ts';
import type { PickupService } from '../../../modules/pickup/service.ts';
import { bookingOfNow } from './order-facts.ts';
import { readInShort } from './order-in-short.ts';
import { payStateOf, readPaymentRows } from './order-money.ts';

export const ORDERS_PER_PAGE = 20;

const LONGEST_WORDS = 200;
const FEWEST_DIGITS = 4;
const START_OF_DAY = '00:00';
const ORDER_NUMBER = /^#?(\d{1,9})$/;
const PHONE_CHARACTERS = /^\+?[\d\s()./-]+$/;
const COUNTRY_OR_ZERO = /^(?:\+31|0031)0?|^0/;

const words = z.string().trim().max(LONGEST_WORDS).default('');

export const OrderQuestion = z.object({
    dish: words,
    orderedOn: Day.nullable().default(null),
    page: z.coerce.number().int().positive().default(1),
    payState: z.enum(PayState).nullable().default(null),
    pickupDay: Day.nullable().default(null),
    pickupTime: ClockTime.nullable().default(null),
    state: z.enum(OrderState).nullable().default(null),
    words,
});
export type OrderQuestion = z.infer<typeof OrderQuestion>;

export interface FoundOrders {
    readonly orders: readonly OrderInShort[];
    readonly page: number;
    readonly perPage: number;
    readonly total: number;
}

type Ids = ReadonlySet<string>;

interface Like {
    readonly $ilike: string;
}

type ContactFilter = FilterableOrderProps & {
    readonly email?: Like;
    readonly shipping_address?: Readonly<
        Partial<Record<'first_name' | 'last_name' | 'phone', Like>>
    >;
};

function like(text: string): Like {
    return {
        $ilike: `%${text.replaceAll(/[\\%_]/g, String.raw`\$&`)}%`,
    };
}

export function phoneDigitsOf(text: string): string | null {
    if (!PHONE_CHARACTERS.test(text)) {
        return null;
    }
    const digits = text
        .replace('(0)', '')
        .replaceAll(/[^\d+]/g, '')
        .replace(COUNTRY_OR_ZERO, '')
        .replaceAll(/\D/g, '');
    return digits.length >= FEWEST_DIGITS ? digits : null;
}

function ordersOf(scope: MedusaContainer): OrdersService {
    return scope.resolve<OrdersService>(ORDERS_MODULE);
}

async function findByRecord(
    scope: MedusaContainer,
    text: string,
): Promise<string[]> {
    const number = ORDER_NUMBER.exec(text)?.[1];
    const phone = cleanPhone(text);
    const { phoneKey } = phone === null ? {} : personKeys({ phone });
    const wanted = [
        ...(number === undefined ? [] : [{ visible_number: Number(number) }]),
        ...(phoneKey === undefined ? [] : [{ phone_key: phoneKey }]),
    ];
    if (wanted.length === 0) {
        return [];
    }
    const records = await ordersOf(scope).listOrderRecords(
        { $or: wanted },
        { select: ['id', 'order_id'] },
    );
    return records.map((record) => record.order_id);
}

function nameOrEmail(part: string): ContactFilter {
    const places: ContactFilter[] = [
        { email: like(part) },
        { shipping_address: { first_name: like(part) } },
        { shipping_address: { last_name: like(part) } },
    ];
    return { $or: places };
}

async function findByContact(
    scope: MedusaContainer,
    text: string,
): Promise<string[]> {
    const digits = phoneDigitsOf(text);
    const matches: ContactFilter[] =
        digits === null
            ? text.split(/\s+/).map(nameOrEmail)
            : [{ shipping_address: { phone: like(digits) } }];
    const orders = await scope
        .resolve(Modules.ORDER)
        .listOrders({ $and: matches }, { select: ['id'] });
    return orders.map(({ id }) => id);
}

async function findByWords(
    scope: MedusaContainer,
    text: string,
): Promise<Ids | null> {
    if (text === '') {
        return null;
    }
    const byRecord = await findByRecord(scope, text);
    return ORDER_NUMBER.test(text) && byRecord.length > 0
        ? new Set(byRecord)
        : new Set([...byRecord, ...(await findByContact(scope, text))]);
}

async function findByDish(
    scope: MedusaContainer,
    dish: string,
): Promise<Ids | null> {
    if (dish === '') {
        return null;
    }
    const lines = await ordersOf(scope).listOrderLineAmounts(
        { amount: { $gt: 0 }, name: like(dish), part: AmountPart.Goods },
        { select: ['id', 'order_id'] },
    );
    return new Set(lines.map((line) => line.order_id));
}

async function findByPickup(
    scope: MedusaContainer,
    { pickupDay, pickupTime }: OrderQuestion,
): Promise<Ids | null> {
    if (pickupDay === null && pickupTime === null) {
        return null;
    }
    const pickup = scope.resolve<PickupService>(PICKUP_MODULE);
    const isWanted = ({ starts_at }: { readonly starts_at: Date }): boolean =>
        (pickupDay === null || dayOf(starts_at) === pickupDay) &&
        (pickupTime === null || timeOf(starts_at) === pickupTime);
    const matching = await pickup.listPickupBookings({
        order_id: { $ne: null },
        ...(pickupDay !== null && { day: pickupDay }),
    });
    const orderIds = matching
        .filter(isWanted)
        .flatMap(({ order_id }) => order_id ?? []);
    if (orderIds.length === 0) {
        return new Set();
    }
    const all = await pickup.listPickupBookings(
        { order_id: [...new Set(orderIds)] },
        { order: { created_at: 'DESC', id: 'DESC' } },
    );
    const ofOrders = Map.groupBy(all, ({ order_id }) => order_id);
    return new Set(
        [...ofOrders].flatMap(([orderId, bookings]) => {
            const booking = bookingOfNow(bookings);
            return orderId !== null && booking !== null && isWanted(booking)
                ? [orderId]
                : [];
        }),
    );
}

function cut(sets: readonly (Ids | null)[]): Ids | null {
    return sets.reduce<Ids | null>(
        (kept, next) =>
            kept === null || next === null
                ? (kept ?? next)
                : kept.intersection(next),
        null,
    );
}

function recordFilter({ orderedOn, state }: OrderQuestion, ids: Ids | null) {
    return {
        ...(ids !== null && { order_id: [...ids] }),
        ...(state !== null && { state }),
        ...(orderedOn !== null && {
            placed_at: {
                $gte: momentOf(orderedOn, START_OF_DAY),
                $lt: momentOf(addDays(orderedOn, 1), START_OF_DAY),
            },
        }),
    };
}

async function withPayState(
    scope: MedusaContainer,
    question: OrderQuestion,
    ids: Ids | null,
): Promise<Ids | null> {
    const { orderedOn, payState, state } = question;
    if (payState === null) {
        return ids;
    }
    const records = await ordersOf(scope).listOrderRecords(
        recordFilter(question, ids),
        { select: ['id', 'order_id'] },
    );
    const orderIds = records.map((record) => record.order_id);
    const isEveryOrder = ids === null && orderedOn === null && state === null;
    const paymentsOf = await readPaymentRows(
        scope,
        isEveryOrder ? null : orderIds,
    );
    return new Set(
        orderIds.filter((id) => payStateOf(paymentsOf(id)) === payState),
    );
}

export async function findOrders(
    scope: MedusaContainer,
    question: OrderQuestion,
): Promise<FoundOrders> {
    const { dish, page, words: text } = question;
    const found = cut(
        await Promise.all([
            findByWords(scope, text),
            findByDish(scope, dish),
            findByPickup(scope, question),
        ]),
    );
    const ids =
        found?.size === 0 ? found : await withPayState(scope, question, found);
    const answer = { page, perPage: ORDERS_PER_PAGE };
    if (ids?.size === 0) {
        return { ...answer, orders: [], total: 0 };
    }
    const [records, total] = await ordersOf(scope).listAndCountOrderRecords(
        recordFilter(question, ids),
        {
            order: { placed_at: 'DESC', id: 'DESC' },
            skip: (page - 1) * ORDERS_PER_PAGE,
            take: ORDERS_PER_PAGE,
        },
    );
    return { ...answer, orders: await readInShort(scope, records), total };
}
