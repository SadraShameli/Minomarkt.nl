import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderView } from '@minomarkt/shared/shapes/order';
import { Locale } from '@minomarkt/shared/values/locale';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '~/lib/problem';
import { ORDERS_MODULE } from '~/modules/orders/index';
import {
    type AskedOrder,
    findAskedOrder,
    viewOfOrder,
} from '~/workflows/checkout/read-order-view';

const { readCustomerOf, readCustomerOrders, readMessagesWays } = vi.hoisted(
    () => ({
        readCustomerOf: vi.fn(),
        readCustomerOrders: vi.fn(),
        readMessagesWays: vi.fn(),
    }),
);

vi.mock('~/workflows/orders/read-order-points', () => ({
    readCustomerOf,
}));
vi.mock('~/workflows/orders/read/customer-order', () => ({
    readCustomerOrders,
}));
vi.mock('~/workflows/messages/messages-way', () => ({
    readMessagesWays,
}));

const updateOrderRecords = vi.fn();
const KEY = 'k'.repeat(43);

const scope = {
    resolve: (name: string) =>
        name === ORDERS_MODULE
            ? {
                  updateOrderRecords,
                  listOrderRecords: async ({
                      visible_number,
                  }: {
                      visible_number: number;
                  }) =>
                      visible_number === 1042
                          ? [
                                {
                                    access_key: KEY,
                                    id: 'record_1',
                                    language: Locale.Dutch,
                                    order_id: 'order_1',
                                },
                            ]
                          : [],
              }
            : undefined,
} as unknown as MedusaContainer;

async function ask(changes: Partial<AskedOrder>) {
    const { orderId } = await findAskedOrder(scope, {
        customerId: null,
        key: null,
        number: '1042',
        ...changes,
    });
    return orderId;
}

beforeEach(() => {
    readCustomerOf.mockReset().mockResolvedValue('cus_1');
});

describe('who may see an order', () => {
    it('remembers only authorized actions for later messages', async () => {
        const asked = { customerId: null, key: KEY, number: '1042' };
        const { rememberLanguage } = await findAskedOrder(scope, asked);
        await expect(
            findAskedOrder(scope, { ...asked, key: null }),
        ).rejects.toThrow();
        expect(updateOrderRecords).not.toHaveBeenCalled();
        await rememberLanguage(Locale.Persian);
        expect(updateOrderRecords).toHaveBeenCalledExactlyOnceWith({
            id: 'record_1',
            contact_language: Locale.Persian,
        });
    });

    it('is the one with its key', async () => {
        expect(await ask({ key: KEY })).toBe('order_1');
        expect(await ask({ customerId: 'cus_2', key: KEY })).toBe('order_1');
    });

    it('is the owner who signed in, also with a wrong key', async () => {
        expect(await ask({ customerId: 'cus_1' })).toBe('order_1');
        expect(await ask({ customerId: 'cus_1', key: 'wrong' })).toBe(
            'order_1',
        );
    });

    it.each<[string, Partial<AskedOrder>]>([
        ['no key', {}],
        ['a wrong key', { key: 'wrong' }],
        ['a number that is not there', { key: KEY, number: '1043' }],
        ['a number that is no number', { key: KEY, number: 'order_1' }],
        ['a number with more', { key: KEY, number: '1042 or 1' }],
        ['another customer', { customerId: 'cus_2' }],
    ])('gets the same answer with %s', async (_name, asked) => {
        const problem = await ask(asked).then(
            () => null,
            (error: unknown) => readProblem(error),
        );
        expect(problem).toEqual({ code: ProblemCode.NotFound, values: {} });
    });

    it('gives the order of a guest to nobody who signed in', async () => {
        readCustomerOf.mockResolvedValue(null);
        await expect(ask({ customerId: 'cus_1' })).rejects.toThrow();
    });
});

describe('the order that is shown', () => {
    it.each(['email', null])(
        'says how messages reach the customer: %s',
        async (messagesBy) => {
            vi.spyOn(OrderView, 'parse').mockImplementation(
                (view) => view as OrderView,
            );
            const contact = { email: 'sam@example.test', phone: '0612345678' };
            readCustomerOrders.mockResolvedValue([{ contact, possible: {} }]);
            readMessagesWays.mockResolvedValue([messagesBy]);
            expect(
                await viewOfOrder(scope, 'order_1', Locale.Dutch),
            ).toMatchObject({
                contact,
                messagesBy,
            });
            expect(readMessagesWays).toHaveBeenCalledWith(scope, [contact]);
        },
    );
});
