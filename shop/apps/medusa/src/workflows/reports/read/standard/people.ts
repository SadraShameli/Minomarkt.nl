import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { OrderState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { ORDERS_MODULE } from '../../../../modules/orders/index.ts';
import type { OrdersService } from '../../../../modules/orders/service.ts';

export const ERASED_CUSTOMER = 'Verwijderde klant';

const NEVER_RECEIVED: OrderState[] = [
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

const OrderOfAccount = OrderOfPerson.pick({ customer: true, id: true });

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
                    email: email || null,
                    name: fullName(address) || email || ERASED_CUSTOMER,
                    phone: address?.phone || null,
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
): Promise<ReadonlyMap<string, PersonOfOrder>> {
    const [records, { data }] = await Promise.all([
        scope.resolve<OrdersService>(ORDERS_MODULE).listOrderRecords(
            { state: { $nin: NEVER_RECEIVED } },
            {
                order: { placed_at: 'ASC', id: 'ASC' },
                select: ['id', 'order_id', 'email_key', 'phone_key'],
            },
        ),
        scope.resolve(ContainerRegistrationKeys.QUERY).graph({
            entity: 'order',
            fields: ['id', 'customer.id', 'customer.has_account'],
        }),
    ]);
    const accounts = new Map(
        z
            .array(OrderOfAccount)
            .parse(data)
            .flatMap(({ customer, id }) =>
                customer?.has_account ? [[id, customer.id] as const] : [],
            ),
    );
    const people = new People();
    for (const { email_key, order_id, phone_key } of records) {
        const account = accounts.get(order_id);
        const keys =
            account === undefined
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
        records.map(({ order_id }) => {
            const personId = people.rootOf(`order:${order_id}`);
            const isFirst = !known.has(personId);
            known.add(personId);
            return [order_id, { isFirst, personId }];
        }),
    );
}
