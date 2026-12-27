import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { z } from 'zod';

import type { PersonData } from '../erase/source.ts';
import { phoneDigitsOf } from './find-people.ts';
import { DIGITS_OF_PHONE, EMAIL_OF_ORDER } from './person-rows.ts';

export interface PersonQuestion {
    readonly customerId?: string | null;
    readonly email?: string | null;
    readonly leaveOut?: readonly string[];
    readonly provenPhone?: string | null;
}

export interface OrderToChoose {
    readonly id: string;
    readonly name: string;
    readonly number: string;
}

export interface FoundPersonData {
    readonly person: PersonData;
    readonly samePhone: readonly OrderToChoose[];
}

const text = z
    .string()
    .nullable()
    .transform((value) => value?.trim() ?? '');

const Customers = z.object({
    rows: z.array(z.object({ email: text, id: z.string(), phone: text })),
});

const Orders = z.object({
    rows: z.array(
        z.object({
            email: text,
            first_name: text,
            id: z.string(),
            is_own: z.boolean(),
            last_name: text,
            phone: text,
            visible_number: z.number(),
        }),
    ),
});

const CUSTOMERS = `
    select "id", "email", "phone" from "customer"
    where "id" = ? or ${EMAIL_OF_ORDER('"email"')} = any(?)
    order by "created_at", "id"`;

const REMOVED = `select "id" from "order" where "deleted_at" is not null`;

const ORDERS_WITH_PHONE = (wanted: string): string => `
    select "order"."id" from "order_address" as "address"
    join "order" on "order"."shipping_address_id" = "address"."id"
        and "order"."deleted_at" is null
    where ${DIGITS_OF_PHONE('"address"."phone"')} ${wanted}`;

const ORDERS = `
    with "contact" as not materialized (
        select "order"."id", lower(trim("order"."email")) as "email",
            "address"."first_name", "address"."last_name",
            "address"."phone", "record"."visible_number",
            ${DIGITS_OF_PHONE('"address"."phone"')} as "digits",
            "order"."customer_id",
            exists (
                select 1 from "customer"
                where "customer"."id" = "order"."customer_id"
                    and "customer"."has_account"
                    and "customer"."deleted_at" is null
            ) as "has_account"
        from "order_record" as "record"
        join "order" on "order"."id" = "record"."order_id"
        left join "order_address" as "address"
            on "address"."id" = "order"."shipping_address_id"
    ), "own" as materialized (
        select * from "contact"
        where "id" in (
            select "id" from "order"
            where "customer_id" = any(:customers) and "deleted_at" is null
            union
            select "id" from "order"
            where ${EMAIL_OF_ORDER('"email"')} = any(:emails)
            union ${ORDERS_WITH_PHONE('= any(:proven)')}
            union ${REMOVED}
        ) and (
            "customer_id" = any(:customers)
            or (not "has_account" and "email" = any(:emails))
            or (not "has_account" and coalesce("email", '') = ''
                and "digits" = any(:proven))
        )
    ), "phone" as (
        select unnest(cast(:phones as text[])) as "digits"
        union select "digits" from "own" where "digits" <> ''
    )
    select "own".*, true as "is_own" from "own"
    union all
    select "contact".*, false as "is_own" from "contact"
    where "digits" in (select "digits" from "phone")
        and "id" in (
            ${ORDERS_WITH_PHONE('in (select "digits" from "phone")')}
            union ${REMOVED}
        )
        and not exists (
            select 1 from "own" where "own"."id" = "contact"."id"
        )
    order by "visible_number"`;

function unique(values: readonly string[]): string[] {
    return [...new Set(values.filter(Boolean))];
}

function digitsOf(phones: readonly string[]): string[] {
    return unique(phones.map((phone) => phoneDigitsOf(phone) ?? ''));
}

export async function findPersonData(
    scope: MedusaContainer,
    { customerId, email, leaveOut = [], provenPhone }: PersonQuestion,
): Promise<FoundPersonData> {
    const database = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    const readCustomers = async (emails: readonly string[]) =>
        Customers.parse(
            await database.raw(CUSTOMERS, [
                customerId ?? '',
                emails,
            ] as never),
        ).rows;
    const asked = unique([email?.trim().toLowerCase() ?? '']);
    const first = await readCustomers(asked);
    const emails = unique([
        ...asked,
        ...first.map((customer) => customer.email.toLowerCase()),
    ]);
    const customers = await readCustomers(emails);
    const customerIds = customers.map(({ id }) => id);
    const phones = unique([provenPhone?.trim() ?? '']);
    const knownPhones = unique([
        ...phones,
        ...customers.map(({ phone }) => phone),
    ]);
    const { rows } = Orders.parse(
        await database.raw(ORDERS, {
            customers: customerIds,
            emails,
            phones: digitsOf(knownPhones),
            proven: digitsOf(phones),
        } as never),
    );
    const own = rows.filter(
        ({ id, is_own: isOwn }) => isOwn && !leaveOut.includes(id),
    );
    return {
        person: {
            customerIds,
            emails,
            orderIds: own.map(({ id }) => id),
            ownEmails: unique([...emails, ...own.map((one) => one.email)]),
            ownPhones: unique([
                ...knownPhones,
                ...own.map(({ phone }) => phone),
            ]),
            phones,
        },
        samePhone: rows
            .filter(({ is_own: isOwn }) => !isOwn)
            .map((order) => ({
                id: order.id,
                name: `${order.first_name} ${order.last_name}`.trim(),
                number: String(order.visible_number),
            })),
    };
}
