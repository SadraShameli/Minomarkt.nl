import { WayToPay } from '@minomarkt/shared/values/order';
import { beforeEach, expect, it, vi } from 'vitest';

import { submitOrder } from '~/features/checkout/submit-order';

const { placeOrder } = vi.hoisted(() => ({ placeOrder: vi.fn() }));

vi.mock('next/headers', () => ({
    headers: () => Promise.resolve(new Headers()),
}));
vi.mock('~/environment', () => ({
    environment: { SITE_ADDRESS: 'https://shop.example.test' },
}));
vi.mock('~/features/cart/server/cart-cookie', () => ({
    readCartOfVisitor: () => Promise.resolve({ id: 'cart_1', keptUntil: 1 }),
}));
vi.mock('~/features/measuring', () => ({
    readOrderMeasuring: () => null,
    readOrderOrigin: () => null,
}));
vi.mock('~/features/pickup-status/pass-cookie', () => ({
    forgetPassCode: () => Promise.resolve(),
    readPassCode: () => Promise.resolve(null),
}));
vi.mock('~/server/shop', () => ({
    placeOrder,
    readSettings: () =>
        Promise.resolve({ google: { measurementId: '' } }),
}));

const ADDRESS = '/afrekenen/order-received/1/?key=abc';
const MOLLIE = 'https://www.mollie.com/checkout/example';
const SENT = {
    agreedChanges: [],
    cardToken: null,
    expectedTotalCents: 2100,
    key: 'one-key-per-page',
    method: null,
    pickup: { day: '2027-01-13', end: '18:15', start: '18:00' },
    pickupConfirmed: true,
    way: WayToPay.Cash,
};

beforeEach(() => {
    placeOrder.mockReset();
});

it.each([
    ['a safe address to pay', MOLLIE, MOLLIE],
    ['an unsafe address', 'https://evil.example.test/pay', ADDRESS],
    ['nothing to pay online', null, ADDRESS],
])('sends the customer on with %s', async (_, payAddress, next) => {
    placeOrder.mockResolvedValue({
        address: ADDRESS,
        number: '1',
        orderId: 'order_1',
        payAddress,
    });
    await expect(submitOrder(SENT)).resolves.toEqual({ next });
});
