import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, expect, it, vi } from 'vitest';

import { endSession } from '~/features/account/server/actions';

const calls = vi.hoisted(() => ({
    clearLinkCode: vi.fn(),
    clearSession: vi.fn(),
    endCustomerSession: vi.fn(),
    forgetCart: vi.fn(),
    passMessages: vi.fn(),
    readCustomer: vi.fn(),
    readSession: vi.fn(),
}));

vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('~/components/messages/pass-messages', () => ({
    PassedFor: { NextVisit: 600 },
    passMessages: calls.passMessages,
}));
vi.mock('~/features/account/link/link-cookie', () => ({
    clearLinkCode: calls.clearLinkCode,
}));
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
    readCustomer: calls.readCustomer,
}));

beforeEach(() => {
    vi.clearAllMocks();
    calls.readCustomer.mockResolvedValue({ customer: { id: 'cus_1' } });
});

it('ends the session at the shop before the cookie goes', async () => {
    calls.readSession.mockResolvedValue('token');
    expect(await endSession('cus_1')).toEqual({ received: true });
    const [ended = 0] = calls.endCustomerSession.mock.invocationCallOrder;
    const [cleared = 0] = calls.clearSession.mock.invocationCallOrder;
    expect(ended).toBeGreaterThan(0);
    expect(ended).toBeLessThan(cleared);
});

it('leaves no cart and no code of a mail for the next person', async () => {
    calls.readSession.mockResolvedValue('token');
    await endSession('cus_1');
    expect(calls.forgetCart).toHaveBeenCalledOnce();
    expect(calls.clearLinkCode).toHaveBeenCalledOnce();
});

it('only empties the cookies of who was not signed in', async () => {
    calls.readSession.mockResolvedValue(null);
    await endSession('cus_1');
    expect(calls.endCustomerSession).not.toHaveBeenCalled();
    expect(calls.clearSession).toHaveBeenCalledOnce();
});

it('leaves somebody else signed in, with their cart', async () => {
    calls.readSession.mockResolvedValue('token');
    expect(await endSession('cus_2')).toMatchObject({
        code: ProblemCode.ChangedMeanwhile,
    });
    expect(calls.endCustomerSession).not.toHaveBeenCalled();
    expect(calls.clearSession).not.toHaveBeenCalled();
    expect(calls.forgetCart).not.toHaveBeenCalled();
    expect(calls.passMessages).toHaveBeenCalledExactlyOnceWith(
        [
            {
                kind: 'info',
                text: 'Je was hier al uitgelogd. Er is nu een ander account ingelogd.',
            },
        ],
        600,
    );
});

it('signs out while the shop does not say who is signed in', async () => {
    calls.readSession.mockResolvedValue('token');
    calls.readCustomer.mockResolvedValue({
        code: ProblemCode.Busy,
        values: {},
    });
    expect(await endSession('cus_1')).toEqual({ received: true });
    expect(calls.clearSession).toHaveBeenCalledOnce();
});
