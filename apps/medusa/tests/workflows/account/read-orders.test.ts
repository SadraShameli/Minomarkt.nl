import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { OwnOrdersQuestion } from '@minomarkt/shared/shapes/account';
import { OrderView } from '@minomarkt/shared/shapes/order';
import { Locale } from '@minomarkt/shared/values/locale';
import { OrderState } from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ORDERS_MODULE } from '~/modules/orders/index';
import { readOrders } from '~/workflows/account/read-orders';

vi.mock('~/workflows/messages/messages-way', () => ({
    readMessagesWay: async () => null,
}));
vi.mock('~/workflows/orders/read/customer-order', () => ({
    readCustomerOrder: async (_: unknown, orderId: string) => ({
        orderId,
        possible: {},
    }),
}));

interface Row {
    readonly customer: string;
    readonly dishes: readonly string[];
    readonly number: number;
    readonly state: OrderState;
}

const ME = 'cus_me';

let rows: Row[];

function idOf({ number }: Row): string {
    return `order_${number}`;
}

const graph = vi.fn(
    async ({
        filters,
    }: {
        fields: string[];
        filters: { customer_id?: string; id?: string[] };
    }) => ({
        data: rows
            .filter(
                (row) =>
                    row.customer === filters.customer_id ||
                    filters.id?.includes(idOf(row)),
            )
            .map((row) => ({
                id: idOf(row),
                items: row.dishes.map((title) => ({
                    product_title: title,
                    title,
                })),
            })),
    }),
);

const listOrderRecords = async ({ order_id }: { order_id: string[] }) =>
    rows
        .filter((row) => order_id.includes(idOf(row)))
        .toSorted((one, other) => other.number - one.number)
        .map((row) => ({
            order_id: idOf(row),
            state: row.state,
            visible_number: row.number,
        }));

const parts: Record<string, unknown> = {
    [ContainerRegistrationKeys.QUERY]: { graph },
    [ORDERS_MODULE]: { listOrderRecords },
};
const scope = {
    resolve: (name: string) => parts[name],
} as unknown as MedusaContainer;

async function read(question: object = {}) {
    const answer = await readOrders(
        scope,
        ME,
        OwnOrdersQuestion.parse(question),
        Locale.Dutch,
    );
    return {
        ...answer,
        orders: answer.orders.map((order) => Object.values(order)[0]),
    };
}

function mine(number: number, state: OrderState, ...dishes: string[]): Row {
    return { customer: ME, dishes, number, state };
}

beforeEach(() => {
    graph.mockClear();
    vi.spyOn(OrderView, 'parse').mockImplementation(
        (order) => order as OrderView,
    );
    rows = [
        mine(1001, OrderState.PickedUp, 'Köfte schotel', 'Cola'),
        mine(1002, OrderState.Ready, 'Pizza Salami'),
        mine(1003, OrderState.Cancelled, 'Pizza Tonno'),
        mine(1004, OrderState.NotPickedUp, 'Cola'),
        mine(1005, OrderState.WaitingForPayment, 'Crème brûlée'),
        {
            customer: 'cus_other',
            dishes: ['Pizza Salami'],
            number: 1006,
            state: OrderState.Ready,
        },
    ];
});

describe('the orders of a customer', () => {
    it('start with the open ones, then the newest', async () => {
        const { orders, perKind, total } = await read();
        expect(orders).toEqual([
            'order_1005',
            'order_1002',
            'order_1004',
            'order_1003',
            'order_1001',
        ]);
        expect(total).toBe(5);
        expect(perKind).toEqual({
            cancelled: 1,
            not_picked_up: 1,
            open: 2,
            picked_up: 1,
        });
    });

    it.each([
        ['kofte', ['order_1001']],
        ['pizza', ['order_1002', 'order_1003']],
        ['PIZZA salami', ['order_1002']],
        ['#1003', ['order_1003']],
        [
            '100',
            [
                'order_1005',
                'order_1002',
                'order_1004',
                'order_1003',
                'order_1001',
            ],
        ],
        ['creme', ['order_1005']],
        ['soep', []],
    ])('are found with "%s"', async (search, found) => {
        expect((await read({ search })).orders).toEqual(found);
    });

    it.each([{}, { search: 'salami' }, { search: '1006' }, { kind: 'open' }])(
        'never hold one of somebody else with %j',
        async (question) => {
            const { orders } = await read(question);
            expect(orders).not.toContain('order_1006');
        },
    );

    it.each([
        ['', 1],
        ['k', 1],
        ['#1003', 1],
        ['pizza', 2],
        ['pizza 1003', 2],
    ])('read their dishes only for a word: "%s"', async (search, times) => {
        await read({ search });
        expect(graph).toHaveBeenCalledTimes(times);
        expect(graph.mock.calls[0]?.[0].fields).toEqual(['id']);
    });

    it('count every kind within a search', async () => {
        const { orders, perKind, total } = await read({
            kind: 'cancelled',
            search: 'pizza',
        });
        expect(orders).toEqual(['order_1003']);
        expect(total).toBe(1);
        expect(perKind).toMatchObject({ cancelled: 1, open: 1, picked_up: 0 });
    });

    it('come ten at a time', async () => {
        rows = Array.from({ length: 23 }, (_, index) =>
            mine(2000 + index, OrderState.PickedUp, 'Cola'),
        );
        expect((await read({ page: '1' })).orders).toHaveLength(10);
        expect((await read({ page: '3' })).orders).toEqual([
            'order_2002',
            'order_2001',
            'order_2000',
        ]);
        expect((await read({ page: '4' })).orders).toEqual([]);
    });

    it('are none for a new customer', async () => {
        rows = [];
        expect(await read()).toMatchObject({ orders: [], total: 0 });
    });
});
