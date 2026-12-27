import type { AuthContext } from '@medusajs/framework/http';
import type { MedusaContainer } from '@medusajs/framework/types';
import { MedusaError, Modules } from '@medusajs/framework/utils';
import { describe, expect, it, vi } from 'vitest';

import {
    readCustomer,
    requireCustomer,
} from '~/modules/people/access/require-customer';
import { PEOPLE_MODULE } from '~/modules/people/index';

const CUSTOMER = 'cus_invented';
const EMAIL = 'invented@example.test';
const SIGNED_OUT_AT = new Date('2027-01-09T12:00:00.400Z');
const SECOND_OF_SIGN_OUT = Math.floor(SIGNED_OUT_AT.getTime() / 1000);

const AUTH: AuthContext = {
    actor_id: CUSTOMER,
    actor_type: 'customer',
    auth_identity_id: 'authid_invented',
    app_metadata: {},
    iat: SECOND_OF_SIGN_OUT + 1,
    user_metadata: {},
};

const UNAUTHORIZED = { type: MedusaError.Types.UNAUTHORIZED };

function makeScope({
    ended = null,
    customers = [{ email: EMAIL, id: CUSTOMER }],
    profiles = [{ id: 'cusprof_1', sessions_valid_after: SIGNED_OUT_AT }],
}: {
    ended?: object | null;
    customers?: { email: string; id: string }[];
    profiles?: { id: string; sessions_valid_after: Date | null }[];
} = {}) {
    const listCustomerProfiles = vi.fn(async () => profiles);
    const modules: Readonly<Record<string, unknown>> = {
        [Modules.CUSTOMER]: { listCustomers: async () => customers },
        [Modules.CACHING]: { get: async () => ended },
        [PEOPLE_MODULE]: { listCustomerProfiles },
    };
    const scope = {
        resolve: (name: string) => modules[name],
    } as unknown as MedusaContainer;
    return { listCustomerProfiles, scope };
}

describe('requireCustomer', () => {
    it('gives the customer of a token made after the last sign-out', async () => {
        const { scope } = makeScope();
        expect(await requireCustomer(scope, AUTH)).toEqual({
            customerId: CUSTOMER,
            email: EMAIL,
        });
    });

    it('accepts a customer without a row in customer_profile', async () => {
        const { scope } = makeScope({ profiles: [] });
        expect(await requireCustomer(scope, AUTH)).toEqual({
            customerId: CUSTOMER,
            email: EMAIL,
        });
    });

    it('accepts a customer who never signed out everywhere', async () => {
        const { scope } = makeScope({
            profiles: [{ id: 'cusprof_1', sessions_valid_after: null }],
        });
        expect(await requireCustomer(scope, AUTH)).toEqual({
            customerId: CUSTOMER,
            email: EMAIL,
        });
    });

    it.each([
        ['nobody', undefined],
        ['a customer without a number', { ...AUTH, actor_id: '' }],
        ['a staff member', { ...AUTH, actor_type: 'user' }],
        ['an API key', { ...AUTH, actor_type: 'api-key' }],
        ['an old token', { ...AUTH, iat: SECOND_OF_SIGN_OUT - 60 }],
        ['a token of the same second', { ...AUTH, iat: SECOND_OF_SIGN_OUT }],
        ['a token without a moment', { ...AUTH, iat: undefined }],
    ])('refuses %s', async (_name, auth) => {
        const { scope } = makeScope();
        await expect(requireCustomer(scope, auth)).rejects.toMatchObject(
            UNAUTHORIZED,
        );
    });

    it('refuses a customer who was removed', async () => {
        const { scope } = makeScope({ customers: [], profiles: [] });
        await expect(requireCustomer(scope, AUTH)).rejects.toMatchObject(
            UNAUTHORIZED,
        );
    });

    it('reads the database once per request', async () => {
        const { listCustomerProfiles, scope } = makeScope();
        const request = { ...AUTH };
        await readCustomer(scope, request);
        await requireCustomer(scope, request);
        expect(listCustomerProfiles).toHaveBeenCalledTimes(1);
        await requireCustomer(scope, { ...AUTH });
        expect(listCustomerProfiles).toHaveBeenCalledTimes(2);
    });

    it('never gives an answer of another request', async () => {
        const request = { ...AUTH };
        await requireCustomer(makeScope().scope, request);
        const { scope } = makeScope({ customers: [], profiles: [] });
        await expect(requireCustomer(scope, request)).rejects.toMatchObject(
            UNAUTHORIZED,
        );
    });
});

describe('readCustomer', () => {
    it('gives the customer of a good token', async () => {
        const { scope } = makeScope();
        expect(await readCustomer(scope, AUTH)).toEqual({
            customerId: CUSTOMER,
            email: EMAIL,
        });
    });

    it('sees a guest in a visitor whose session ended elsewhere', async () => {
        const { scope } = makeScope();
        const old = { ...AUTH, iat: SECOND_OF_SIGN_OUT - 60 };
        expect(await readCustomer(scope, old)).toBeNull();
        expect(await readCustomer(scope, undefined)).toBeNull();
    });
});

describe('a session that was signed out', () => {
    const numbered = { ...AUTH, exp: SECOND_OF_SIGN_OUT + 60, jti: 'one' };

    it('is refused from then on', async () => {
        const { scope } = makeScope({ ended: { isEnded: true } });
        expect(await readCustomer(scope, numbered)).toBeNull();
    });

    it('works until then', async () => {
        const { scope } = makeScope();
        expect((await readCustomer(scope, numbered))?.customerId).toBe(
            CUSTOMER,
        );
    });
});
