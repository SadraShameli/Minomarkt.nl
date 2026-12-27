import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderView } from '@minomarkt/shared/shapes/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '~/lib/problem';
import { ORDERS_MODULE } from '~/modules/orders/index';
import {
    type AskedOrder,
    findAskedOrder,
    viewOfOrder,
} from '~/workflows/checkout/read-order-view';

const { readCustomerOf, readCustomerOrder, readMessagesWay } = vi.hoisted(
    () => ({
        readCustomerOf: vi.fn(),
        readCustomerOrder: vi.fn(),
        readMessagesWay: vi.fn(),
    }),
);

vi.mock('~/workflows/orders/read-order-points', () => ({
    readCustomerOf,
}));
vi.mock('~/workflows/orders/read/customer-order', () => ({
    readCustomerOrder,
}));
vi.mock('~/workflows/messages/language-of', () => ({
    languageOfOrder: async () => 'nl',
}));
vi.mock('~/workflows/messages/person-message', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    readMessagesWay,
}));

const KEY = 'k'.repeat(43);

const scope = {
    resolve: (name: string) =>
        name === ORDERS_MODULE
            ? {
                  listOrderRecords: async ({
                      visible_number,
                  }: {
                      visible_number: number;
                  }) =>
                      visible_number === 1042
                          ? [{ access_key: KEY, order_id: 'order_1' }]
                          : [],
              }
            : undefined,
} as unknown as MedusaContainer;

function ask(changes: Partial<AskedOrder>) {
    return findAskedOrder(scope, {
        customerId: null,
        key: null,
        number: '1042',
        ...changes,
    });
}

beforeEach(() => {
    readCustomerOf.mockReset().mockResolvedValue('cus_1');
});

describe('who may see an order', () => {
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
            readCustomerOrder.mockResolvedValue({ contact, possible: {} });
            readMessagesWay.mockResolvedValue(messagesBy);
            expect(await viewOfOrder(scope, 'order_1')).toMatchObject({
                contact,
                messagesBy,
            });
            expect(readMessagesWay).toHaveBeenCalledWith(scope, contact);
        },
    );
});
