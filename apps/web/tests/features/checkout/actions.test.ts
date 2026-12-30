import { ProblemCode } from '@minomarkt/shared/problems';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import { answerAsShop } from '@minomarkt/web/tests/server/answer-as-shop';
import { beforeEach, expect, it, vi } from 'vitest';

import { saveDetails, submitOrder } from '~/features/checkout/actions';

const { placeOrder, setDetails } = vi.hoisted(() => ({
    placeOrder: vi.fn(),
    setDetails: vi.fn(),
}));

vi.mock('next/headers', () => ({
    headers: () => Promise.resolve(new Headers()),
}));
vi.mock('~/environment', () => ({
    environment: { SITE_ADDRESS: 'https://shop.example.test' },
}));
vi.mock('~/features/cart/server/cart-cookie', () => ({
    readCartOfVisitor: () => Promise.resolve({ id: 'cart_1', keptUntil: 1 }),
    readVisit: () => Promise.resolve(null),
}));
vi.mock('~/features/measuring', () => ({
    readOrderMeasuring: () => null,
    readOrderOrigin: () => null,
}));
vi.mock('~/features/pickup-status/pass-cookie', () => ({
    readPassCode: () => Promise.resolve(null),
}));
vi.mock('~/server/session', () => ({
    readSession: () => Promise.resolve('invented-token'),
}));
vi.mock('~/server/shop', () => ({
    placeOrder,
    readCustomer: () => Promise.resolve({ customer: { id: 'cus_1' } }),
    readSettings: () => Promise.resolve({ google: { measurementId: '' } }),
    setDetails,
}));

const ADDRESS = '/afrekenen/bestelling-ontvangen/1/?code=abc';
const MOLLIE = 'https://www.mollie.com/checkout/example';
const SENT = {
    agreedChanges: [],
    cardToken: null,
    expectedTotalCents: 2100,
    key: 'one-key-per-page',
    method: null,
    owner: 'cus_1',
    pickup: { day: '2027-01-13', end: '18:15', start: '18:00' },
    pickupConfirmed: true,
    way: WayToPay.Cash,
};

beforeEach(() => {
    placeOrder.mockReset();
});

it.each([
    ['a safe address to pay', MOLLIE, MOLLIE],
    ['an unsafe address', 'http://evil.example.test/pay', ADDRESS],
    ['nothing to pay online', null, ADDRESS],
])('sends the customer on with %s', async (_, payAddress, next) => {
    placeOrder.mockResolvedValue({
        address: ADDRESS,
        number: '1',
        orderId: 'order_1',
        payAddress,
    });
    await expect(submitOrder(SENT)).resolves.toEqual({
        next,
        ...(next === MOLLIE && { order: { number: '1', key: 'abc' } }),
    });
});

it.each(Object.values(PayMethod))(
    'uses the server link for %s and ignores a visitor destination',
    async (method) => {
        const payAddress = `https://${method}.example.test/pay`;
        placeOrder.mockResolvedValue({
            address: ADDRESS,
            number: '1',
            orderId: 'order_1',
            payAddress,
        });
        const sent = {
            ...SENT,
            method,
            payAddress: 'https://evil.example.test/',
            way: WayToPay.Online,
        };
        await expect(submitOrder(sent)).resolves.toEqual({
            next: payAddress,
            order: { number: '1', key: 'abc' },
        });
        expect(placeOrder.mock.lastCall?.[1]).not.toHaveProperty('payAddress');
    },
);

it('sends whose page it is no further than the site', async () => {
    placeOrder.mockResolvedValue({
        address: ADDRESS,
        number: '1',
        orderId: 'order_1',
        payAddress: null,
    });
    await submitOrder(SENT);
    expect(placeOrder.mock.lastCall?.[1]).not.toHaveProperty('owner');
});

it('says that another customer is signed in', async () => {
    placeOrder.mockImplementation(answerAsShop('cus_1', {}));
    setDetails.mockImplementation(answerAsShop('cus_1', {}));
    const refused = {
        kept: undefined,
        problem: { code: ProblemCode.ChangedMeanwhile },
    };
    expect(await submitOrder({ ...SENT, owner: 'cus_2' })).toMatchObject(
        refused,
    );
    expect(
        await saveDetails({
            details: { firstName: 'Noor' },
            key: 'one-key-per-page',
            owner: 'cus_2',
        }),
    ).toMatchObject(refused);
});
