import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { OrderState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { textOrNull } from '~/lib/text-or-null';

export const ERASED_CUSTOMER = 'Verwijderde klant';

const NEVER_RECEIVED: readonly OrderState[] = [
    OrderState.WaitingForPayment,
    OrderState.PaymentExpired,
];

const words = z.string().nullish();

const OrderOfPerson = z.object({
    id: z.string(),
    email: words,
    customer: z.object({ id: z.string(), has_account: z.boolean() }).nullish(),
    shipping_address: z
        .object({ first_name: words, last_name: words, phone: words })
        .nullish(),
});

const KEYS_OF = (order: string): string => `cross join lateral (
        values ('email', ${order}."email_key"), ('phone', ${order}."phone_key")
    ) as "own" ("kind", "value")`;

const ORDERS_OF_SAME_PEOPLE = `
    with recursive "received" as not materialized (
        select "record"."id", "record"."order_id", "record"."placed_at",
            "record"."email_key", "record"."phone_key",
            "account"."id" as "account"
        from "order_record" as "record"
        left join "order" on "order"."id" = "record"."order_id"
            and "order"."deleted_at" is null
        left join "customer" as "account"
            on "account"."id" = "order"."customer_id"
            and "account"."has_account" and "account"."deleted_at" is null
        where "record"."deleted_at" is null
            and "record"."state" <> all(?)
    ), "asked" as materialized (
        select * from "received" where "order_id" = any(?)
    ), "guest_key" ("kind", "value") as (
        select "own"."kind", "own"."value" from "asked"
        ${KEYS_OF('"asked"')}
        where "asked"."account" is null and "own"."value" is not null
        union
        select "own"."kind", "own"."value" from "guest_key"
        join lateral (
            select "email_key", "phone_key" from "received"
            where "guest_key"."kind" = 'email' and "account" is null
                and "email_key" = "guest_key"."value"
            union all
            select "email_key", "phone_key" from "received"
            where "guest_key"."kind" = 'phone' and "account" is null
                and "phone_key" = "guest_key"."value"
        ) as "same" on true
        ${KEYS_OF('"same"')}
        where "own"."value" is not null
    )
    select "order_id", "email_key", "phone_key", "account" from "received"
    where "order_id" in (
        select "order_id" from "asked"
        union
        select "id" from "order" where "deleted_at" is null
            and "customer_id" in (select "account" from "asked")
        union
        select "order_id" from "order_record"
        where "deleted_at" is null and "email_key" is not null
            and "email_key" in (
                select "value" from "guest_key" where "kind" = 'email'
            )
        union
        select "order_id" from "order_record"
        where "deleted_at" is null and "phone_key" is not null
            and "phone_key" in (
                select "value" from "guest_key" where "kind" = 'phone'
            )
    )
    order by "placed_at", "id"`;

const OrdersOfPeople = z.object({
    rows: z.array(
        z.object({
            account: z.string().nullable(),
            email_key: z.string().nullable(),
            order_id: z.string(),
            phone_key: z.string().nullable(),
        }),
    ),
});

export interface OrderContact {
    readonly accountId: string | null;
    readonly email: string | null;
    readonly name: string;
    readonly phone: string | null;
}

export interface PersonOfOrder {
    readonly isFirst: boolean;
    readonly personId: string;
}

export function fullName(
    person:
        | { first_name?: string | null; last_name?: string | null }
        | null
        | undefined,
): string {
    return [person?.first_name, person?.last_name].filter(Boolean).join(' ');
}

export async function readContacts(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<ReadonlyMap<string, OrderContact>> {
    if (orderIds.length === 0) {
        return new Map();
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: [
                'id',
                'email',
                'customer.id',
                'customer.has_account',
                'shipping_address.first_name',
                'shipping_address.last_name',
                'shipping_address.phone',
            ],
            filters: { id: [...orderIds] },
        });
    return new Map(
        z
            .array(OrderOfPerson)
            .parse(data)
            .map(({ customer, email, id, shipping_address: address }) => [
                id,
                {
                    accountId: customer?.has_account ? customer.id : null,
                    email: textOrNull(email),
                    name:
                        textOrNull(fullName(address)) ??
                        textOrNull(email) ??
                        ERASED_CUSTOMER,
                    phone: textOrNull(address?.phone),
                },
            ]),
    );
}

class People {
    readonly #joined = new Map<string, string>();

    rootOf(key: string): string {
        let root = key;
        let next = this.#joined.get(root);
        while (next !== undefined) {
            root = next;
            next = this.#joined.get(root);
        }
        return root;
    }

    join(one: string, other: string): void {
        const first = this.rootOf(one);
        const second = this.rootOf(other);
        if (first !== second) {
            this.#joined.set(first, second);
        }
    }
}

export async function readPeopleOfOrders(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<ReadonlyMap<string, PersonOfOrder>> {
    if (orderIds.length === 0) {
        return new Map();
    }
    const found: unknown = await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw(ORDERS_OF_SAME_PEOPLE, [[...NEVER_RECEIVED], [...orderIds]]);
    const { rows } = OrdersOfPeople.parse(found);
    const people = new People();
    for (const { account, email_key, order_id, phone_key } of rows) {
        const keys =
            account === null
                ? [
                      ...(email_key ? [`email:${email_key}`] : []),
                      ...(phone_key ? [`phone:${phone_key}`] : []),
                  ]
                : [`account:${account}`];
        for (const key of keys) {
            people.join(`order:${order_id}`, key);
        }
    }
    const known = new Set<string>();
    return new Map(
        rows.map(({ order_id }) => {
            const personId = people.rootOf(`order:${order_id}`);
            const isFirst = !known.has(personId);
            known.add(personId);
            return [order_id, { isFirst, personId }];
        }),
    );
}
