import type { AuthContext } from '@medusajs/framework/http';
import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '../../../src/lib/problem.ts';
import { ORDERS_MODULE } from '../../../src/modules/orders/index.ts';
import {
    type AskedOrder,
    findAskedOrder,
} from '../../../src/workflows/checkout/read-order-view.ts';

const { readCustomer, readCustomerOf } = vi.hoisted(() => ({
    readCustomerOf: vi.fn(),
    readCustomer: vi.fn(),
}));

vi.mock('../../../src/modules/people/access/require-customer.ts', () => ({
    readCustomer,
}));
vi.mock('../../../src/workflows/orders/read-order-points.ts', () => ({
    readCustomerOf,
}));
vi.mock('../../../src/workflows/orders/read/customer-order.ts', () => ({
    readCustomerOrder: vi.fn(),
}));

const KEY = 'k'.repeat(43);

const listOrderRecords = vi.fn(
    async ({ visible_number }: { visible_number: number }) =>
        visible_number === 1042
            ? [{ access_key: KEY, order_id: 'order_1' }]
            : [],
);

const scope = {
    resolve: (name: string) =>
        name === ORDERS_MODULE ? { listOrderRecords } : undefined,
} as unknown as MedusaContainer;

function signedIn(id: string): AuthContext {
    return { actor_id: id } as AuthContext;
}

function ask(changes: Partial<AskedOrder>) {
    return findAskedOrder(scope, {
        auth: undefined,
        key: null,
        number: '1042',
        ...changes,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    readCustomerOf.mockResolvedValue('cus_1');
    readCustomer.mockImplementation(
        async (_scope: unknown, auth: AuthContext | undefined) =>
            auth ? { customerId: auth.actor_id } : null,
    );
});

describe('who may see an order', () => {
    it('is the one with its key', async () => {
        expect(await ask({ key: KEY })).toBe('order_1');
        expect(readCustomer).not.toHaveBeenCalled();
    });

    it('is the owner who signed in, also with a wrong key', async () => {
        const auth = signedIn('cus_1');
        expect(await ask({ auth })).toBe('order_1');
        expect(await ask({ auth, key: 'wrong' })).toBe('order_1');
    });

    it.each<[string, Partial<AskedOrder>]>([
        ['no key', {}],
        ['a wrong key', { key: 'wrong' }],
        ['a number that is not there', { key: KEY, number: '1043' }],
        ['a number that is no number', { key: KEY, number: 'order_1' }],
        ['a number with more', { key: KEY, number: '1042 or 1' }],
        ['another customer', { auth: signedIn('cus_2') }],
    ])('gets the same answer with %s', async (_name, asked) => {
        const problem = await ask(asked).then(
            () => null,
            (error: unknown) => readProblem(error),
        );
        expect(problem).toEqual({ code: ProblemCode.NotFound, values: {} });
    });

    it('gives nothing extra to a session that has ended', async () => {
        readCustomer.mockResolvedValue(null);
        await expect(ask({ auth: signedIn('cus_1') })).rejects.toThrow();
        expect(await ask({ auth: signedIn('cus_1'), key: KEY })).toBe(
            'order_1',
        );
    });

    it('gives the order of a guest to nobody who signed in', async () => {
        readCustomerOf.mockResolvedValue(null);
        await expect(ask({ auth: signedIn('cus_1') })).rejects.toThrow();
    });
});
