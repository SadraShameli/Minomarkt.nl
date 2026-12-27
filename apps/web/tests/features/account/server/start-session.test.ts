import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
    enterSession,
    startSession,
} from '~/features/account/server/start-session';

const { joinCart, store, writeSession } = vi.hoisted(() => ({
    joinCart: vi.fn(),
    store: { has: vi.fn(), set: vi.fn() },
    writeSession: vi.fn(),
}));

vi.mock('next/headers', () => ({
    cookies: () => Promise.resolve(store),
    headers: () => Promise.resolve(new Headers()),
}));
vi.mock('~/features/cart/server/join-cart', () => ({ joinCart }));
vi.mock('~/server/session', () => ({ writeSession }));

beforeEach(() => {
    joinCart.mockResolvedValue([]);
});

afterEach(() => {
    vi.resetAllMocks();
});

it.each([
    [false, 'login'],
    [true, 'sign_up'],
])('counts a new account %s as %s', async (newAccount, event) => {
    await startSession({ keepUntil: null, newAccount, token: 'invented' });
    expect(writeSession).toHaveBeenCalledExactlyOnceWith({
        keepUntil: null,
        token: 'invented',
    });
    expect(store.set).toHaveBeenCalledExactlyOnceWith(
        'mino_analytics_flash',
        event,
        expect.objectContaining({ maxAge: 120 }),
    );
});

it('never counts staff', async () => {
    store.has.mockReturnValue(true);
    await startSession({
        keepUntil: '2027-01-23T12:00:00.000Z',
        newAccount: false,
        token: 'invented',
    });
    expect(writeSession).toHaveBeenCalledWith({
        keepUntil: new Date('2027-01-23T12:00:00.000Z'),
        token: 'invented',
    });
    expect(store.set).not.toHaveBeenCalled();
});

it('joins the cart once the session is there', async () => {
    await startSession({
        keepUntil: null,
        newAccount: false,
        token: 'invented',
    });
    expect(joinCart).toHaveBeenCalledOnce();
    expect(writeSession).toHaveBeenCalledBefore(joinCart);
});

it('keeps what the customer must read for the next page', async () => {
    const text = 'De korting "PROEF" is vervallen; bekijk je mandje.';
    joinCart.mockResolvedValue([text]);
    await enterSession({ keepUntil: null, token: 'invented' });
    expect(store.set).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
            maxAge: 600,
            name: 'mino_messages',
            value: JSON.stringify([{ kind: 'info', text }]),
        }),
    );
});

it('writes nothing when the cart did not change', async () => {
    await enterSession({ keepUntil: null, token: 'invented' });
    expect(joinCart).toHaveBeenCalledOnce();
    expect(store.set).not.toHaveBeenCalled();
});
