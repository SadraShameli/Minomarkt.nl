import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { OrderState } from '@minomarkt/shared/values/order';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PEOPLE_MODULE } from '../../../src/modules/people/index.ts';
import { PICKUP_MODULE } from '../../../src/modules/pickup/index.ts';
import { POINTS_MODULE } from '../../../src/modules/points/index.ts';
import type { OwnOrder } from '../../../src/workflows/account/read-orders.ts';
import { readAccount } from '../../../src/workflows/account/read-account.ts';

const calls = vi.hoisted(() => ({
    points: { enabled: true },
    readOrdersToClaim: vi.fn(),
    readOwnOrders: vi.fn(),
}));

vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    readSettings: async () => calls.points,
}));
vi.mock('../../../src/workflows/account/claim-orders.ts', () => ({
    readOrdersToClaim: calls.readOrdersToClaim,
}));
vi.mock('../../../src/workflows/account/read-orders.ts', () => ({
    readOwnOrders: calls.readOwnOrders,
    readViews: async (_: unknown, orders: readonly OwnOrder[]) =>
        orders.map(({ orderId }) => orderId),
}));
vi.mock('../../../src/workflows/account/save-messages.ts', () => ({
    readMessages: async () => ({
        newsletter: false,
        reminder: true,
        reviewRequest: true,
    }),
}));
vi.mock('../../../src/workflows/account/save-pickup-time.ts', () => ({
    keepOffered: (time: string | null) => time,
    readOfferedTimes: async () => ['18:00'],
}));

const NOW = new Date('2027-01-09T18:00:00Z');

const retrieveCustomer = vi.fn();
const customer = {
    email: 'noor@example.test',
    first_name: 'Noor',
    last_name: null,
    phone: null,
};
const listCustomerProfiles = vi.fn();
const listAuthIdentities = vi.fn();
const listPickupBookings = vi.fn();
const parts: Record<string, unknown> = {
    [Modules.AUTH]: { listAuthIdentities },
    [Modules.CUSTOMER]: { retrieveCustomer },
    [PEOPLE_MODULE]: { listCustomerProfiles },
    [PICKUP_MODULE]: { listPickupBookings },
    [POINTS_MODULE]: {
        readBalance: async () => ({ balance: 24, free: 14, pending: 3 }),
    },
};
const scope = {
    resolve: (name: string) => parts[name],
} as unknown as MedusaContainer;

function orders(...states: OrderState[]) {
    calls.readOwnOrders.mockResolvedValue(
        states.map((state, index) => ({ orderId: `order_${index}`, state })),
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: NOW });
    calls.points.enabled = true;
    calls.readOrdersToClaim.mockResolvedValue(['order_a', 'order_b']);
    listCustomerProfiles.mockResolvedValue([
        { confirmed_email: 'Noor@example.test', preferred_pickup_time: '18:00' },
    ]);
    retrieveCustomer.mockResolvedValue(customer);
    listAuthIdentities.mockResolvedValue([]);
    listPickupBookings.mockResolvedValue([]);
    orders();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the overview', () => {
    it('starts with the pickup that comes first', async () => {
        orders(
            OrderState.PickedUp,
            OrderState.Received,
            OrderState.Ready,
            OrderState.Cancelled,
            OrderState.WaitingForPayment,
        );
        listPickupBookings.mockResolvedValue([{ order_id: 'order_2' }]);
        const { lastOrders, nextOrder } = await readAccount(scope, 'cus_1');
        expect(nextOrder).toBe('order_2');
        expect(lastOrders).toEqual(['order_0', 'order_1', 'order_3']);
        expect(listPickupBookings.mock.calls[0]?.[0]).toMatchObject({
            order_id: ['order_1', 'order_2'],
            starts_at: { $gte: new Date('2027-01-09T14:00:00Z') },
        });
    });

    it('has no next order when nothing is in the kitchen', async () => {
        orders(OrderState.WaitingForPayment, OrderState.PickedUp);
        const { lastOrders, nextOrder } = await readAccount(scope, 'cus_1');
        expect(nextOrder).toBeNull();
        expect(lastOrders).toEqual(['order_0', 'order_1']);
        expect(listPickupBookings).not.toHaveBeenCalled();
    });

    it('counts guest orders only for a confirmed address', async () => {
        expect(await readAccount(scope, 'cus_1')).toMatchObject({
            emailConfirmed: true,
            ordersToClaim: 2,
        });
        listCustomerProfiles.mockResolvedValue([
            { confirmed_email: 'old@example.test' },
        ]);
        expect(await readAccount(scope, 'cus_1')).toMatchObject({
            emailConfirmed: false,
            ordersToClaim: null,
        });
    });

    it.each([
        ['emailpass', true, false],
        ['old-password', true, false],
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

    it('holds no points while the programme is off', async () => {
        expect((await readAccount(scope, 'cus_1')).points).toEqual({
            balance: 24,
            pending: 3,
        });
        calls.points.enabled = false;
        expect((await readAccount(scope, 'cus_1')).points).toBeNull();
    });
});
