import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { SHOP_TIME_ZONE } from '@minomarkt/shared/dates';
import {
    AmountPart,
    BookingState,
    PaymentOutcome,
    PayState,
    RefundPurpose,
    RefundState,
} from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { DIGITS_OF_PHONE } from '~/workflows/customers/read/person-rows';

type Value = Date | number | string | readonly string[];

export interface OrderFilter {
    readonly sql: string;
    readonly values: readonly Value[];
}

const Found = z.object({
    rows: z.tuple([z.object({ ids: z.array(z.string()), total: z.int() })]),
});

const START_TIME = (column: string): string =>
    `((${column} at time zone '${SHOP_TIME_ZONE}')::time)`;

const OF_ORDER = (table: string): string =>
    `"${table}"."order_id" = "record"."order_id"
        and "${table}"."deleted_at" is null`;

const BOOKED = `select "id", "amount_cents" from "mollie_payment"
    where ${OF_ORDER('mollie_payment')}
        and "outcome" = '${PaymentOutcome.Booked}'`;

const COLLECTED = `select "id", "amount_cents" from "cash_payment"
    where ${OF_ORDER('cash_payment')} and "taken_back_at" is null`;

const PAID = `(select coalesce(sum("amount_cents"), 0)
    from (${BOOKED} union all ${COLLECTED}) as "payment")`;

const REFUNDED = (purpose: '<>' | '='): string => `(
    select coalesce(sum("amount_cents"), 0) from "refund_record"
    where ${OF_ORDER('refund_record')}
        and "state" in ('${RefundState.AtMollie}', '${RefundState.Done}')
        and "purpose" ${purpose} '${RefundPurpose.Difference}'
        and ("mollie_payment_id" in (select "id" from (${BOOKED}) as "online")
            or "cash_payment_id" in (
                select "id" from (${COLLECTED}) as "cash"
            )))`;

const CHARGED_BACK = `(
    select coalesce(sum("amount_cents"), 0) from "chargeback"
    where "deleted_at" is null and "reversed_on" is null
        and "mollie_payment_id" in (
            select "id" from (${BOOKED}) as "online"
        ))`;

export const PAY_STATE = `(
    select case
        when "charged_back" > 0 then '${PayState.ChargedBack}'
        when "paid" <= 0 then '${PayState.ToPay}'
        when "refunded" >= "paid" then '${PayState.Refunded}'
        when "refunded" > 0 then '${PayState.PartRefunded}'
        else '${PayState.Paid}'
    end
    from (
        select ${CHARGED_BACK} as "charged_back",
            ${PAID} - ${REFUNDED('=')} as "paid",
            ${REFUNDED('<>')} as "refunded"
    ) as "money")`;

const ORDER_OF_ADDRESS = `select "order"."id" from "order_address" as "address"
    join "order" on "order"."shipping_address_id" = "address"."id"`;

function partOf(text: string): string {
    return `%${text.replaceAll(/[\\%_]/g, String.raw`\$&`)}%`;
}

export function byIds(ids: readonly string[]): OrderFilter {
    return { sql: '"record"."order_id" = any(?::text[])', values: [ids] };
}

function byName(word: string): OrderFilter {
    const part = partOf(word);
    return {
        sql: `"record"."order_id" in (
            select "id" from "order" where "email" ilike ?
            union ${ORDER_OF_ADDRESS}
            where "address"."first_name" ilike ?
                or "address"."last_name" ilike ?)`,
        values: [part, part, part],
    };
}

function byPhone(digits: string): OrderFilter {
    return {
        sql: `"record"."order_id" in (${ORDER_OF_ADDRESS}
            where ${DIGITS_OF_PHONE('"address"."phone"')} like ?)`,
        values: [partOf(digits)],
    };
}

function join(filters: readonly OrderFilter[], word: 'and' | 'or'): OrderFilter {
    return {
        sql: `(${filters.map(({ sql }) => sql).join(` ${word} `)})`,
        values: filters.flatMap(({ values }) => values),
    };
}

export function byContact(
    text: string,
    digits: string | null,
    knownIds: readonly string[],
): OrderFilter {
    const contact =
        digits === null
            ? join(text.split(/\s+/).map(byName), 'and')
            : byPhone(digits);
    return knownIds.length === 0
        ? contact
        : join([byIds(knownIds), contact], 'or');
}

export function byDish(name: string): OrderFilter {
    return {
        sql: `"record"."order_id" in (
            select "order_id" from "order_line_amount"
            where "name" ilike ? and "part" = '${AmountPart.Goods}'
                and "amount" > 0 and "deleted_at" is null)`,
        values: [partOf(name)],
    };
}

export function byPickup(day: string | null, time: string | null): OrderFilter {
    return {
        sql: `"record"."order_id" in (
            select "booking"."order_id" from "pickup_booking" as "booking"
            where "booking"."deleted_at" is null
                ${day === null ? '' : 'and "booking"."day" = ?'}
                ${
                    time === null
                        ? ''
                        : `and ${START_TIME('"booking"."starts_at"')} = ?::time`
                }
                and ("booking"."state" = '${BookingState.Active}'
                    or not exists (
                        select 1 from "pickup_booking" as "other"
                        where "other"."order_id" = "booking"."order_id"
                            and "other"."deleted_at" is null
                            and ("other"."state" = '${BookingState.Active}'
                                or ("other"."created_at", "other"."id") >
                                    ("booking"."created_at", "booking"."id"))
                    )))`,
        values: [day, time].filter((value) => value !== null),
    };
}

export async function findOrderIds(
    scope: MedusaContainer,
    filters: readonly OrderFilter[],
    { skip, take }: { readonly skip: number; readonly take: number },
): Promise<{ readonly ids: readonly string[]; readonly total: number }> {
    const wanted = join(
        [{ sql: '"record"."deleted_at" is null', values: [] }, ...filters],
        'and',
    );
    const found: unknown = await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw(
            `with "found" as materialized (
                select "record"."order_id", "record"."placed_at", "record"."id"
                from "order_record" as "record" where ${wanted.sql}
            )
            select (select count(*) from "found")::int as "total",
                array(
                    select "order_id" from "found"
                    order by "placed_at" desc, "id" desc
                    limit ? offset ?
                ) as "ids"`,
            [...wanted.values, take, skip],
        );
    return Found.parse(found).rows[0];
}

const WORDS_INDEX = (table: string, column: string): string =>
    `create index if not exists "IDX_${table}_${column}_words"
        on "${table}" using gin ("${column}" gin_trgm_ops)`;

export const ORDER_SEARCH_INDEXES: readonly string[] = [
    'create extension if not exists pg_trgm',
    WORDS_INDEX('order', 'email'),
    WORDS_INDEX('order_address', 'first_name'),
    WORDS_INDEX('order_address', 'last_name'),
    WORDS_INDEX('order_line_amount', 'name'),
    `create index if not exists "IDX_pickup_booking_start_time"
        on "pickup_booking" (${START_TIME('"starts_at"')})`,
    `create index if not exists "IDX_pickup_booking_of_order"
        on "pickup_booking" ("order_id", "created_at", "id")`,
];
