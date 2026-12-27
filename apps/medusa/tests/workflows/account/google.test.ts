import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import { createMedusaContainer, Modules } from '@medusajs/framework/utils';
import { AccountPlace, GooglePurpose } from '@minomarkt/shared/shapes/sign-in';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '~/lib/problem';
import { finishGoogle, startGoogle } from '~/workflows/account/google';

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));

const STATE = 'ab'.repeat(32);
const LOCATION = `https://accounts.google.com/o/oauth2/v2/auth?state=${STATE}`;

const auth = { authenticate: vi.fn(), validateCallback: vi.fn() };
const kept = new Map<string, unknown>();
const cache = {
    clear: async ({ key }: { key: string }) => {
        kept.delete(key);
    },
    get: async ({ key }: { key: string }) => kept.get(key) ?? null,
    set: async ({ data, key }: { data: unknown; key: string }) => {
        kept.set(key, data);
    },
};

let scope: MedusaContainer;

async function problemOf(work: Promise<unknown>) {
    const error = await work.then(
        () => null,
        (error: unknown) => error,
    );
    return readProblem(error)?.code;
}

function start(purpose: GooglePurpose, customerId: string | null = null) {
    return startGoogle(scope, {
        customerId,
        language: 'tr',
        purpose,
        returnTo: AccountPlace.Details,
    });
}

function finish(customerId: string | null = null, state = STATE) {
    return finishGoogle(scope, {
        code: '4/invented&client_id=evil',
        customerId,
        state,
        visitor: '192.0.2.1',
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('SHOP_MODE', 'test');
    kept.clear();
    scope = createMedusaContainer();
    scope.register(Modules.AUTH, asValue(auth));
    scope.register(Modules.CACHING, asValue(cache));
    auth.authenticate.mockResolvedValue({ location: LOCATION, success: true });
    auth.validateCallback.mockResolvedValue({ success: false });
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('going to Google', () => {
    it('gives the address with the state for the cookie', async () => {
        expect(await start(GooglePurpose.SignIn)).toEqual({
            address: LOCATION,
            state: STATE,
        });
    });

    it('needs a signed-in customer to connect', async () => {
        await expect(start(GooglePurpose.Connect)).rejects.toMatchObject({
            type: 'unauthorized',
        });
        expect(auth.authenticate).not.toHaveBeenCalled();
    });

    it('never leaves a local shop', async () => {
        vi.stubEnv('SHOP_MODE', 'local');
        expect(await problemOf(start(GooglePurpose.SignIn))).toBe(
            'sign_in_failed',
        );
        expect(auth.authenticate).not.toHaveBeenCalled();
    });

    it('says so when Google has no keys', async () => {
        auth.authenticate.mockResolvedValue({ error: 'x', success: false });
        expect(await problemOf(start(GooglePurpose.SignIn))).toBe(
            'sign_in_failed',
        );
    });
});

describe('coming back from Google', () => {
    it('is refused with a state that nobody started', async () => {
        expect(await problemOf(finish())).toBe('sign_in_failed');
        expect(auth.validateCallback).not.toHaveBeenCalled();
    });

    it('works once per state', async () => {
        await start(GooglePurpose.SignIn);
        await problemOf(finish());
        await problemOf(finish());
        expect(auth.validateCallback).toHaveBeenCalledOnce();
    });

    it('sends the code to Google as one value', async () => {
        await start(GooglePurpose.SignIn);
        await problemOf(finish());
        expect(auth.validateCallback).toHaveBeenCalledWith('google', {
            query: { code: '4%2Finvented%26client_id%3Devil', state: STATE },
        });
    });

    it.each([
        ['Email not verified, cannot proceed', 'google_unconfirmed'],
        ['Could not exchange token, 400', 'sign_in_failed'],
        [undefined, 'sign_in_failed'],
    ])('answers "%s" with %s', async (error, code) => {
        auth.validateCallback.mockResolvedValue({ error, success: false });
        await start(GooglePurpose.SignIn);
        expect(await problemOf(finish())).toBe(code);
    });

    it.each([null, 'cus_other'])(
        'connects nothing when %s is signed in now',
        async (customerId) => {
            await start(GooglePurpose.Connect, 'cus_1');
            expect(await problemOf(finish(customerId))).toBe('sign_in_failed');
            expect(auth.validateCallback).not.toHaveBeenCalled();
        },
    );
});
