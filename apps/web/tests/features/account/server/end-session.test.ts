import { beforeEach, expect, it, vi } from 'vitest';

import { endSession } from '~/features/account/server/actions';

const calls = vi.hoisted(() => ({
    clearSession: vi.fn(),
    endCustomerSession: vi.fn(),
    forgetCart: vi.fn(),
    readSession: vi.fn(),
}));

vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('~/features/account/server/start-session', () => ({
    keepSession: vi.fn(),
}));
vi.mock('~/features/cart/server/cart-cookie', () => ({
    forgetCart: calls.forgetCart,
}));
vi.mock('~/server/session', () => ({
    clearSession: calls.clearSession,
    readSession: calls.readSession,
}));
vi.mock('~/server/shop', () => ({
    endCustomerSession: calls.endCustomerSession,
}));

beforeEach(() => {
    vi.clearAllMocks();
});

it('ends the session at the shop before the cookie goes', async () => {
    calls.readSession.mockResolvedValue('token');
    await endSession();
    const [ended = 0] = calls.endCustomerSession.mock.invocationCallOrder;
    const [cleared = 0] = calls.clearSession.mock.invocationCallOrder;
    expect(ended).toBeGreaterThan(0);
    expect(ended).toBeLessThan(cleared);
});

it('only empties the cookies of who was not signed in', async () => {
    calls.readSession.mockResolvedValue(null);
    await endSession();
    expect(calls.endCustomerSession).not.toHaveBeenCalled();
    expect(calls.clearSession).toHaveBeenCalledOnce();
});
