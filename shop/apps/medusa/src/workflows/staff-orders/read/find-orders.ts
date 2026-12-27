import type { MedusaContainer } from '@medusajs/framework/types';
import { addDays, momentOf } from '@minomarkt/shared/dates';
import { cleanPhone } from '@minomarkt/shared/phone';
import { ClockTime, Day } from '@minomarkt/shared/shapes/basics';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import { OrderState, PayState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { personKeys } from '~/lib/person-key';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { readInShort } from './order-in-short.ts';
import {
    byContact,
    byDish,
    byIds,
    byPickup,
    findOrderIds,
    type OrderFilter,
    PAY_STATE,
} from './order-search.ts';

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

async function filterByWords(
    scope: MedusaContainer,
    text: string,
): Promise<OrderFilter[]> {
    if (text === '') {
        return [];
    }
    const known = await findByRecord(scope, text);
    return [
        ORDER_NUMBER.test(text) && known.length > 0
            ? byIds(known)
            : byContact(text, phoneDigitsOf(text), known),
    ];
}

function otherFilters({
    dish,
    orderedOn,
    payState,
    pickupDay,
    pickupTime,
    state,
}: OrderQuestion): OrderFilter[] {
    return [
        ...(dish === '' ? [] : [byDish(dish)]),
        ...(pickupDay === null && pickupTime === null
            ? []
            : [byPickup(pickupDay, pickupTime)]),
        ...(state === null
            ? []
            : [{ sql: '"record"."state" = ?', values: [state] }]),
        ...(orderedOn === null
            ? []
            : [
                  {
                      sql: '"record"."placed_at" >= ? and "record"."placed_at" < ?',
                      values: [
                          momentOf(orderedOn, START_OF_DAY),
                          momentOf(addDays(orderedOn, 1), START_OF_DAY),
                      ],
                  },
              ]),
        ...(payState === null
            ? []
            : [{ sql: `${PAY_STATE} = ?`, values: [payState] }]),
    ];
}

export async function findOrders(
    scope: MedusaContainer,
    question: OrderQuestion,
    perPage: number = ORDERS_PER_PAGE,
): Promise<FoundOrders> {
    const { page, words: text } = question;
    const { ids, total } = await findOrderIds(
        scope,
        [...(await filterByWords(scope, text)), ...otherFilters(question)],
        { skip: (page - 1) * perPage, take: perPage },
    );
    const records =
        ids.length === 0
            ? []
            : await ordersOf(scope).listOrderRecords({ order_id: [...ids] });
    return {
        orders: await readInShort(
            scope,
            records.toSorted(
                (one, other) =>
                    ids.indexOf(one.order_id) - ids.indexOf(other.order_id),
            ),
        ),
        page,
        perPage,
        total,
    };
}
