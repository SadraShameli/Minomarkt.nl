import { getAuthContextFromJwtToken } from '@medusajs/framework/http';
import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { isIssuedAfter } from '../../../src/lib/session.ts';
import { PEOPLE_MODULE } from '../../../src/modules/people/index.ts';
import {
    firstSecondAfter,
    isLongSession,
    makeSession,
} from '../../../src/workflows/account/customer-token.ts';

const SECRET = 'invented-secret-with-enough-characters';
const NOW = new Date('2027-01-09T12:00:10.400Z');
const DAY = 86_400;

const Times = z.object({ exp: z.number(), iat: z.number() });

const listCustomerProfiles = vi.fn();
const parts: Record<string, unknown> = {
    [ContainerRegistrationKeys.CONFIG_MODULE]: {
        projectConfig: { http: { jwtSecret: SECRET } },
    },
    [PEOPLE_MODULE]: { listCustomerProfiles },
};
const scope = {
    resolve: (name: string) => parts[name],
} as unknown as MedusaContainer;

function read(token: string) {
    return getAuthContextFromJwtToken(
        `Bearer ${token}`,
        SECRET,
        ['bearer'],
        ['customer'],
    );
}

function make(staySignedIn: boolean) {
    return makeSession(scope, { customerId: 'cus_1', staySignedIn });
}

beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    listCustomerProfiles.mockReset().mockResolvedValue([]);
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the token of a customer', () => {
    it('is one that Medusa reads as this customer', async () => {
        const { token } = await make(false);
        expect(read(token)).toMatchObject({
            actor_id: 'cus_1',
            actor_type: 'customer',
            app_metadata: { customer_id: 'cus_1' },
        });
    });

    it('counts 14 days for who stays signed in', async () => {
        const { keepUntil, token } = await make(true);
        const { exp, iat } = Times.parse(read(token));
        expect(exp - iat).toBe(14 * DAY);
        expect(keepUntil).toBe('2027-01-23T12:00:10.000Z');
        expect(isLongSession(read(token))).toBe(true);
    });

    it('counts 2 days otherwise, until the browser closes', async () => {
        const { keepUntil, token } = await make(false);
        const { exp, iat } = Times.parse(read(token));
        expect(exp - iat).toBe(2 * DAY);
        expect(keepUntil).toBeNull();
        expect(isLongSession(read(token))).toBe(false);
    });

    it('counts after the sessions ended in the same second', async () => {
        const ended = new Date('2027-01-09T12:00:10.300Z');
        listCustomerProfiles.mockResolvedValue([
            { sessions_valid_after: ended },
        ]);
        const { token } = await make(false);
        expect(isIssuedAfter(read(token) ?? {}, ended)).toBe(true);
    });
});

describe('the second a token counts from', () => {
    it.each([
        [null, 0],
        [new Date(NOW.getTime() - 60_000), 0],
        [NOW, 1],
        [new Date('2027-01-09T12:00:10.000Z'), 1],
    ])('after %s is %i seconds later', (validAfter, later) => {
        expect(firstSecondAfter(NOW, validAfter)).toBe(
            Math.floor(NOW.getTime() / 1000) + later,
        );
    });

    it('does not outlive sessions that end later in that second', () => {
        const iat = firstSecondAfter(NOW, null);
        expect(
            isIssuedAfter({ iat }, new Date('2027-01-09T12:00:10.500Z')),
        ).toBe(false);
    });
});
