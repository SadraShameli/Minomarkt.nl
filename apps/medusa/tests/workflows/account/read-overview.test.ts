import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { Locale } from '@minomarkt/shared/values/locale';
import { OrderState } from '@minomarkt/shared/values/order';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PEOPLE_MODULE } from '~/modules/people/index';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { OwnOrder } from '~/workflows/account/read-orders';
import { readOverview } from '~/workflows/account/read-overview';

const calls = vi.hoisted(() => ({
    readOrdersToClaim: vi.fn(),
    readOwnOrders: vi.fn(),
}));

vi.mock('~/workflows/account/claim-orders', () => ({
    readOrdersToClaim: calls.readOrdersToClaim,
}));
vi.mock('~/workflows/account/read-orders', () => ({
    readOwnOrders: calls.readOwnOrders,
    readViews: async (_: unknown, orders: readonly OwnOrder[]) =>
        orders.map(({ orderId }) => orderId),
}));

const NOW = new Date('2027-01-09T18:00:00Z');

const listCustomerProfiles = vi.fn();
const listPickupBookings = vi.fn();
const parts: Record<string, unknown> = {
    [Modules.CUSTOMER]: {
        retrieveCustomer: async () => ({ email: 'noor@example.test' }),
    },
    [PEOPLE_MODULE]: { listCustomerProfiles },
    [PICKUP_MODULE]: { listPickupBookings },
};
const scope = {
    resolve: (name: string) => parts[name],
} as unknown as MedusaContainer;

const read = () => readOverview(scope, 'cus_1', Locale.Dutch);

function orders(...states: OrderState[]) {
    calls.readOwnOrders.mockResolvedValue(
        states.map((state, index) => ({ orderId: `order_${index}`, state })),
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: NOW });
    calls.readOrdersToClaim.mockResolvedValue(['order_a', 'order_b']);
    listCustomerProfiles.mockResolvedValue([
        { confirmed_email: 'Noor@example.test' },
    ]);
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
        const { lastOrders, nextOrder } = await read();
        expect(nextOrder).toBe('order_2');
        expect(lastOrders).toEqual(['order_0', 'order_1', 'order_3']);
        expect(listPickupBookings.mock.calls[0]?.[0]).toMatchObject({
            order_id: ['order_1', 'order_2'],
            starts_at: { $gte: new Date('2027-01-09T14:00:00Z') },
        });
    });

    it('has no next order when nothing is in the kitchen', async () => {
        orders(OrderState.WaitingForPayment, OrderState.PickedUp);
        const { lastOrders, nextOrder } = await read();
        expect(nextOrder).toBeNull();
        expect(lastOrders).toEqual(['order_0', 'order_1']);
        expect(listPickupBookings).not.toHaveBeenCalled();
    });

    it('counts guest orders only for a confirmed address', async () => {
        expect(await read()).toMatchObject({ ordersToClaim: 2 });
        listCustomerProfiles.mockResolvedValue([
            { confirmed_email: 'old@example.test' },
        ]);
        expect(await read()).toMatchObject({ ordersToClaim: null });
    });
});
