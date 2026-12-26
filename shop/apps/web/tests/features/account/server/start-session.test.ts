import { afterEach, expect, it, vi } from 'vitest';

import { startSession } from '~/features/account/server/start-session';

const { store, writeSession } = vi.hoisted(() => ({
    store: { has: vi.fn(), set: vi.fn() },
    writeSession: vi.fn(),
}));

vi.mock('next/headers', () => ({
    cookies: () => Promise.resolve(store),
    headers: () => Promise.resolve(new Headers()),
}));
vi.mock('~/server/session', () => ({ writeSession }));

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
