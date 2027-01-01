import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PEOPLE_MODULE } from '~/modules/people/index';
import { POINTS_MODULE } from '~/modules/points/index';
import { readAccount } from '~/workflows/account/read-account';

const calls = vi.hoisted(() => ({
    points: { enabled: true },
}));

vi.mock('~/modules/system/settings/read', () => ({
    readSettings: async () => calls.points,
}));
vi.mock('~/workflows/account/save-messages', () => ({
    readMessageChoices: async () => ({
        newsletter: false,
        reminder: true,
        reviewRequest: true,
    }),
}));
vi.mock('~/workflows/account/save-pickup-time', () => ({
    keepOffered: (time: string | null) => time,
    readOfferedTimes: async () => ['18:00'],
}));

const retrieveCustomer = vi.fn();
const customer = {
    email: 'noor@example.test',
    first_name: 'Noor',
    last_name: null,
    phone: null,
};
const listCustomerProfiles = vi.fn();
const listAuthIdentities = vi.fn();
const parts: Record<string, unknown> = {
    [Modules.AUTH]: { listAuthIdentities },
    [Modules.CUSTOMER]: { retrieveCustomer },
    [PEOPLE_MODULE]: { listCustomerProfiles },
    [POINTS_MODULE]: {
        readBalance: async () => ({ balance: 24, free: 14, pending: 3 }),
    },
};
const scope = {
    resolve: (name: string) => parts[name],
} as unknown as MedusaContainer;

beforeEach(() => {
    vi.resetAllMocks();
    calls.points.enabled = true;
    listCustomerProfiles.mockResolvedValue([
        {
            confirmed_email: 'Noor@example.test',
            preferred_pickup_time: '18:00',
        },
    ]);
    retrieveCustomer.mockResolvedValue(customer);
    listAuthIdentities.mockResolvedValue([]);
});

describe('the account', () => {
    it.each([
        ['emailpass', true, false],
        ['google', false, true],
        ['sign-in-link', false, false],
    ])('knows the way "%s"', async (provider, hasPassword, googleConnected) => {
        listAuthIdentities.mockResolvedValue([
            { provider_identities: [{ provider }] },
        ]);
        expect(await readAccount(scope, 'cus_1')).toMatchObject({
            googleConnected,
            hasPassword,
        });
    });

    it.each([
        ['Noortje', 'Noor', 'Noortje'],
        [null, 'Noor', 'Noor'],
        ['', '', 'noor'],
        [null, null, 'noor'],
    ])(
        'greets with a name for %j and %j',
        async (display_name, first_name, shown) => {
            listCustomerProfiles.mockResolvedValue([{ display_name }]);
            retrieveCustomer.mockResolvedValue({ ...customer, first_name });
            const { displayName } = await readAccount(scope, 'cus_1');
            expect(displayName).toBe(shown);
        },
    );

    it.each([
        ['Noor@example.test', true],
        ['old@example.test', false],
    ])('tells whether "%s" is confirmed', async (confirmed_email, is) => {
        listCustomerProfiles.mockResolvedValue([{ confirmed_email }]);
        expect(await readAccount(scope, 'cus_1')).toMatchObject({
            emailConfirmed: is,
        });
    });

    it('holds no points while the programme is off', async () => {
        expect((await readAccount(scope, 'cus_1')).points).toEqual({
            balance: 24,
            pending: 3,
        });
        calls.points.enabled = false;
        expect((await readAccount(scope, 'cus_1')).points).toBeNull();
    });
});
