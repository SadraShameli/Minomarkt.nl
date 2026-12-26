import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { OrderState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

const COUNTRY_OR_ZERO = '^(0031|31|0)0*';

const PERSON_OF_GUEST_RECORD = `'email:' || lower("customer"."email")`;

export const PERSON_OF_CUSTOMER = `case when "customer"."has_account"
    then "customer"."id" else ${PERSON_OF_GUEST_RECORD} end`;

export const DIGITS_OF_PHONE = (column: string): string =>
    `regexp_replace(
        regexp_replace(${column}, '[^0-9]', '', 'g'),
        '${COUNTRY_OR_ZERO}', ''
    )`;

const PERSON_ORDERS = `"person_order" as (
    select "order"."id", "order"."email", "address"."first_name",
        "address"."last_name", "address"."phone", "record"."state",
        "record"."placed_at",
        coalesce(
            "account"."id",
            'email:' || lower(nullif(trim("order"."email"), '')),
            'phone:' || nullif(${DIGITS_OF_PHONE('"address"."phone"')}, ''),
            'order:' || "order"."id"
        ) as "person"
    from "order_record" as "record"
    join "order" on "order"."id" = "record"."order_id"
        and "order"."deleted_at" is null
    left join "order_address" as "address"
        on "address"."id" = "order"."shipping_address_id"
    left join "customer" as "account"
        on "account"."id" = "order"."customer_id"
        and "account"."has_account" and "account"."deleted_at" is null
    where "record"."deleted_at" is null
)`;

const PEOPLE = (matched: string, order: string): string => `
    with ${PERSON_ORDERS},
    "matched" as (${matched}),
    "counted" as (
        select "person", count(*)::int as "orders",
            (count(*) filter (where "state" = ?))::int as "picked_up",
            max("placed_at") as "last_order_at",
            (array_agg("id" order by "placed_at", "id"))[1] as "first_order",
            (array_agg("id" order by "placed_at" desc, "id" desc))[1]
                as "last_order"
        from "person_order"
        where "person" in (select "person" from "matched")
        group by "person"
    ),
    "found" as (
        select "known"."id" as "customer_id",
            coalesce("known"."has_account", false) as "has_account",
            "known"."created_at" as "known_since",
            coalesce("known"."email", "latest"."email") as "email",
            "known"."first_name" as "known_first_name",
            "known"."last_name" as "known_last_name",
            "known"."phone" as "known_phone",
            "latest"."first_name", "latest"."last_name", "latest"."phone",
            coalesce("counted"."orders", 0) as "orders",
            coalesce("counted"."picked_up", 0) as "picked_up",
            "counted"."last_order_at", "counted"."first_order"
        from "matched"
        left join "counted" using ("person")
        left join "person_order" as "latest"
            on "latest"."id" = "counted"."last_order"
        left join lateral (
            select * from "customer"
            where "customer"."deleted_at" is null
                and ${PERSON_OF_CUSTOMER} = "matched"."person"
            order by "customer"."created_at", "customer"."id"
            limit 1
        ) as "known" on true
    )
    select "found".*,
        exists (
            select 1 from "customer"
            where "customer"."deleted_at" is null
                and lower("customer"."email") = lower("found"."email")
                and "customer"."has_account" <> "found"."has_account"
        ) or (
            "found"."has_account" and exists (
                select 1 from "person_order"
                where "person" = 'email:' || lower("found"."email")
            )
        ) as "same_email"
    from "found"
    order by ${order} limit ?`;

export const PeopleOrder = {
    NewestAccount: '"known_since" desc nulls last, "customer_id"',
    NewestOrder: `"last_order_at" desc nulls last,
        "known_since" desc nulls last, "customer_id"`,
} as const;

export type PeopleOrder = (typeof PeopleOrder)[keyof typeof PeopleOrder];

export interface MatchedPeople {
    readonly sql: string;
    readonly values: readonly string[];
}

const text = z.string().nullable();

const PersonRow = z.object({
    customer_id: text,
    email: text,
    first_name: text,
    first_order: text,
    has_account: z.boolean(),
    known_first_name: text,
    known_last_name: text,
    known_phone: text,
    known_since: z.date().nullable(),
    last_name: text,
    last_order_at: z.date().nullable(),
    orders: z.number(),
    phone: text,
    picked_up: z.number(),
    same_email: z.boolean(),
});

export type PersonRow = z.infer<typeof PersonRow>;

const PersonRows = z.object({ rows: z.array(PersonRow) });

const OrderIds = z.object({
    rows: z.array(z.object({ id: z.string(), total: z.number() })),
});

const ORDER_OR_CUSTOMER = `
    select "person" from "person_order" where "id" = ?
    union
    select ${PERSON_OF_CUSTOMER} from "customer"
    where "customer"."id" = ? and "customer"."deleted_at" is null
        and ("customer"."has_account" or "customer"."email" is not null)`;

const ORDERS_OF_PERSON = `
    with ${PERSON_ORDERS}
    select "id", (count(*) over ())::int as "total" from "person_order"
    where "person" in (${ORDER_OR_CUSTOMER})
    order by "placed_at" desc, "id" desc
    limit ? offset ?`;

export async function readPersonRows(
    scope: MedusaContainer,
    { sql, values }: MatchedPeople,
    { order, take }: { readonly order: PeopleOrder; readonly take: number },
): Promise<PersonRow[]> {
    const found: unknown = await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw(PEOPLE(sql, order), [...values, OrderState.PickedUp, take]);
    return PersonRows.parse(found).rows;
}

export async function readPersonRow(
    scope: MedusaContainer,
    personId: string,
): Promise<PersonRow | null> {
    const [row] = await readPersonRows(
        scope,
        { sql: ORDER_OR_CUSTOMER, values: [personId, personId] },
        { order: PeopleOrder.NewestOrder, take: 1 },
    );
    return row ?? null;
}

export async function readOrderIdsOfPerson(
    scope: MedusaContainer,
    personId: string,
    { skip, take }: { readonly skip: number; readonly take: number },
): Promise<{ readonly ids: readonly string[]; readonly total: number }> {
    const found: unknown = await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw(ORDERS_OF_PERSON, [personId, personId, take, skip]);
    const { rows } = OrderIds.parse(found);
    return { ids: rows.map(({ id }) => id), total: rows[0]?.total ?? 0 };
}
