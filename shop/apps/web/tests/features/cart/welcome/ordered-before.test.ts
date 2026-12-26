import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { hasOrderedBefore } from '~/features/cart/welcome/ordered-before';

const { readOwnOrders, readSession } = vi.hoisted(() => ({
    readOwnOrders: vi.fn(),
    readSession: vi.fn(),
}));

vi.mock('~/server/session', () => ({ readSession }));
vi.mock('~/server/shop', () => ({ readOwnOrders }));

const NONE = { cancelled: 0, not_picked_up: 0, open: 0, picked_up: 0 };

beforeEach(() => {
    readSession.mockResolvedValue('token');
});

afterEach(() => {
    vi.resetAllMocks();
});

it('asks nothing for a guest', async () => {
    readSession.mockResolvedValue(null);
    expect(await hasOrderedBefore()).toBe(false);
    expect(readOwnOrders).not.toHaveBeenCalled();
});

it.each([
    [{ orders: [], perKind: NONE }, false],
    [{ orders: [{ payState: 'to_pay' }], perKind: NONE }, false],
    [{ orders: [{ payState: 'paid' }], perKind: NONE }, true],
    [{ orders: [], perKind: { ...NONE, picked_up: 1 } }, true],
    [{ code: 'busy', values: {} }, false],
])('finds a paid order in %o: %o', async (answer, expected) => {
    readOwnOrders.mockResolvedValue(answer);
    expect(await hasOrderedBefore()).toBe(expected);
});
