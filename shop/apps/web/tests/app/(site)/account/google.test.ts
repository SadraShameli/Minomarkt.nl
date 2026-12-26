import { AccountPlace, GooglePurpose } from '@minomarkt/shared/shapes/sign-in';
import { NextRequest } from 'next/server';
import { afterEach, expect, it, vi } from 'vitest';

import { GET } from '~/app/(site)/account/google/route';

const { SITE, finishGoogle, startSession, takeGoogleStart } = vi.hoisted(
    () => ({
        SITE: 'https://shop.example.test',
        finishGoogle: vi.fn(),
        startSession: vi.fn(),
        takeGoogleStart: vi.fn(),
    }),
);

vi.mock('~/environment', () => ({ environment: { SITE_ADDRESS: SITE } }));
vi.mock('~/features/account/google/state-cookie', () => ({
    takeGoogleStart,
}));
vi.mock('~/features/account/server/start-session', () => ({ startSession }));
vi.mock('~/server/shop', () => ({ finishGoogle }));

const START = {
    purpose: GooglePurpose.SignIn,
    returnTo: AccountPlace.Checkout,
    state: 'state-1',
};

async function comeBack(query: string): Promise<string | null> {
    const response = await GET(
        new NextRequest(`http://web.internal:3000/account/google/?${query}`),
    );
    expect(response.headers.get('cache-control')).toBe('no-store');
    return response.headers.get('location');
}

afterEach(() => {
    vi.resetAllMocks();
});

it('signs in and goes on', async () => {
    takeGoogleStart.mockResolvedValue(START);
    finishGoogle.mockResolvedValue({
        keepUntil: null,
        newAccount: true,
        purpose: GooglePurpose.SignIn,
        returnTo: AccountPlace.Checkout,
        token: 'invented',
    });
    expect(await comeBack('code=invented&state=state-1')).toBe(
        `${SITE}/afrekenen/`,
    );
    expect(startSession).toHaveBeenCalledOnce();
});

it.each([
    ['without the cookie', null, 'code=invented&state=state-1'],
    ['with the state of another browser', START, 'code=x&state=state-2'],
    [
        'after stopping at Google',
        START,
        'error=access_denied&state=state-1',
    ],
])('signs nobody in %s', async (_name, start, query) => {
    takeGoogleStart.mockResolvedValue(start);
    expect(await comeBack(query)).toContain('google=sign_in_failed');
    expect(finishGoogle).not.toHaveBeenCalled();
    expect(startSession).not.toHaveBeenCalled();
});

it('connects without starting another session', async () => {
    takeGoogleStart.mockResolvedValue({
        ...START,
        purpose: GooglePurpose.Connect,
    });
    finishGoogle.mockResolvedValue({
        purpose: GooglePurpose.Connect,
        returnTo: AccountPlace.Details,
    });
    expect(await comeBack('code=invented&state=state-1')).toBe(
        `${SITE}/account/bewerken/?google=gekoppeld`,
    );
    expect(startSession).not.toHaveBeenCalled();
});
