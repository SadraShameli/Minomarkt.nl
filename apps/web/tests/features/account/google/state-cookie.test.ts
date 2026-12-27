import { AccountPlace, GooglePurpose } from '@minomarkt/shared/shapes/sign-in';
import { Locale } from '@minomarkt/shared/values/locale';
import { afterEach, expect, it, vi } from 'vitest';

import {
    keepGoogleStart,
    takeGoogleStart,
} from '~/features/account/google/state-cookie';

const { store } = vi.hoisted(() => ({
    store: { get: vi.fn(), set: vi.fn() },
}));

vi.mock('next/headers', () => ({ cookies: () => Promise.resolve(store) }));

const START = {
    language: Locale.English,
    purpose: GooglePurpose.SignIn,
    returnTo: AccountPlace.Checkout,
    state: 'invented-state',
};
const COOKIE = {
    httpOnly: true,
    name: '__Host-mino_google_state',
    path: '/',
    sameSite: 'lax',
    secure: true,
};

afterEach(() => {
    vi.resetAllMocks();
});

it('keeps the start for twenty minutes and gives it back once', async () => {
    await keepGoogleStart(START);
    const [[kept]] = store.set.mock.calls as [[{ value: string }]];
    expect(kept).toMatchObject({ ...COOKIE, maxAge: 1200 });
    store.get.mockReturnValue({ value: kept.value });
    expect(await takeGoogleStart()).toEqual(START);
    expect(store.set).toHaveBeenLastCalledWith({
        ...COOKIE,
        maxAge: 0,
        value: '',
    });
});

it.each([undefined, 'no json', '{"state":"alone"}'])(
    'knows no start in %s',
    async (value) => {
        store.get.mockReturnValue(value && { value });
        expect(await takeGoogleStart()).toBeNull();
    },
);
