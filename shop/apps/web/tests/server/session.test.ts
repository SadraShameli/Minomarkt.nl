import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    clearSession,
    readSession,
    sessionInHeader,
    writeSession,
} from '~/server/session';

const { store } = vi.hoisted(() => ({
    store: { get: vi.fn(), set: vi.fn() },
}));

vi.mock('next/headers', () => ({ cookies: () => Promise.resolve(store) }));

const NAME = '__Host-mino_customer';
const GUARDS = { httpOnly: true, path: '/', sameSite: 'lax', secure: true };
const MARKER = { ...GUARDS, httpOnly: false, name: 'mino_signed_in' };

afterEach(() => {
    vi.resetAllMocks();
});

describe('session of a customer', () => {
    it('reads the token', async () => {
        store.get.mockReturnValue({ name: NAME, value: 'token' });
        await expect(readSession()).resolves.toBe('token');
        expect(store.get).toHaveBeenCalledWith(NAME);
    });

    it.each([undefined, { name: NAME, value: '' }])(
        'gives nothing for %o',
        async (cookie) => {
            store.get.mockReturnValue(cookie);
            await expect(readSession()).resolves.toBeNull();
        },
    );

    it.each([
        [`other=1; ${NAME}=token; last=2`, 'token'],
        [`${NAME}=`, null],
        [`not-${NAME}=token`, null],
        ['', null],
    ])('finds the token in the header %j', (header, token) => {
        expect(sessionInHeader(header)).toBe(token);
    });

    it('keeps the cookie until the end that it is given', async () => {
        const keepUntil = new Date('2027-01-09T12:00:00Z');
        await writeSession({ keepUntil, token: 'token' });
        expect(store.set).toHaveBeenCalledWith({
            ...GUARDS,
            expires: keepUntil,
            name: NAME,
            value: 'token',
        });
        expect(store.set).toHaveBeenCalledWith({
            ...MARKER,
            expires: keepUntil,
            value: '1',
        });
    });

    it('ends with the browser without an end', async () => {
        await writeSession({ keepUntil: null, token: 'token' });
        expect(store.set).toHaveBeenCalledWith({
            ...GUARDS,
            name: NAME,
            value: 'token',
        });
        expect(store.set).toHaveBeenCalledWith({ ...MARKER, value: '1' });
    });

    it('clears with the same guards, or the browser refuses it', async () => {
        await clearSession();
        expect(store.set).toHaveBeenCalledWith({
            ...GUARDS,
            maxAge: 0,
            name: NAME,
            value: '',
        });
        expect(store.set).toHaveBeenCalledWith({
            ...MARKER,
            maxAge: 0,
            value: '',
        });
    });
});
