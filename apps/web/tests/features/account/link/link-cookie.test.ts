import { afterEach, expect, it, vi } from 'vitest';

import {
    clearLinkCode,
    readLinkCode,
    writeLinkCode,
} from '~/features/account/link/link-cookie';

const { store } = vi.hoisted(() => ({
    store: { get: vi.fn(), set: vi.fn() },
}));

vi.mock('next/headers', () => ({ cookies: () => Promise.resolve(store) }));

const COOKIE = {
    httpOnly: true,
    name: '__Host-mino_account_link',
    path: '/',
    sameSite: 'lax',
    secure: true,
};

afterEach(() => {
    vi.resetAllMocks();
});

it('keeps a code for an hour, out of reach of scripts', async () => {
    await writeLinkCode('invented-code');
    expect(store.set).toHaveBeenCalledExactlyOnceWith({
        ...COOKIE,
        maxAge: 3600,
        value: 'invented-code',
    });
});

it('removes the code', async () => {
    await clearLinkCode();
    expect(store.set).toHaveBeenCalledExactlyOnceWith({
        ...COOKIE,
        maxAge: 0,
        value: '',
    });
});

it.each([
    [undefined, null],
    ['', null],
    ['x'.repeat(501), null],
    ['invented-code', 'invented-code'],
])('reads %s', async (value, code) => {
    store.get.mockReturnValue(value === undefined ? undefined : { value });
    expect(await readLinkCode()).toBe(code);
});
