import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { PlaceOrderInput } from '@minomarkt/shared/shapes/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem, throwProblem } from '../../../src/lib/problem.ts';
import { orderAndPay } from '../../../src/workflows/checkout/order-and-pay.ts';

const { captureException, place, start } = vi.hoisted(() => ({
    captureException: vi.fn(),
    place: vi.fn(),
    start: vi.fn(),
}));

vi.mock('@sentry/bun', () => ({ captureException }));
vi.mock('../../../src/workflows/place/place-order.ts', () => ({
    placeOrder: () => ({ run: place }),
}));
vi.mock('../../../src/workflows/payments/start-payment.ts', () => ({
    startPayment: () => ({ run: start }),
}));

const TOKEN = 'tkn_invented';
const PLACED = {
    address: '/afrekenen/order-received/1042/?key=invented',
    number: '1042',
    orderId: 'order_1',
    payAddress: null,
};
const INPUT: PlaceOrderInput = {
    actor: { kind: 'guest' },
    agreedChanges: [],
    cardToken: TOKEN,
    cartId: 'cart_1',
    channel: 'site',
    expectedTotalCents: 2500,
    key: 'invented-key-1',
    measuring: null,
    method: 'creditcard',
    orderPass: null,
    origin: { detail: '', source: 'direct' },
    overTheLimit: false,
    pickup: { day: '2027-01-09', end: '18:15', start: '18:00' },
    pickupConfirmed: true,
    way: 'online',
};

function order() {
    return orderAndPay({} as MedusaContainer, INPUT);
}

beforeEach(() => {
    vi.resetAllMocks();
    place.mockResolvedValue({ result: { ...PLACED, mustStartPayment: true } });
    start.mockResolvedValue({
        result: { attemptId: 'molpay_1', payAddress: 'https://pay.example.test' },
    });
});

describe('ordering and paying', () => {
    it('gives the card token to the payment and nowhere else', async () => {
        expect(await order()).toEqual({
            ...PLACED,
            payAddress: 'https://pay.example.test',
        });
        expect(JSON.stringify(place.mock.calls)).not.toContain(TOKEN);
        expect(start).toHaveBeenCalledExactlyOnceWith({
            input: {
                actor: INPUT.actor,
                cardToken: TOKEN,
                channel: 'site',
                key: 'invented-key-1',
                method: 'creditcard',
                orderId: 'order_1',
            },
        });
    });

    it('starts no payment when there is one, or none is due', async () => {
        place.mockResolvedValue({
            result: { ...PLACED, mustStartPayment: false },
        });
        expect(await order()).toEqual(PLACED);
        expect(start).not.toHaveBeenCalled();
    });

    it.each([ProblemCode.PaymentUnanswered, ProblemCode.PaymentNotPossible])(
        'gives the order when its payment ends in %s',
        async (code) => {
            start.mockImplementation(async () => throwProblem(code, {}));
            expect(await order()).toEqual(PLACED);
            expect(captureException).not.toHaveBeenCalled();
        },
    );

    it('reports an unknown fault without what it holds', async () => {
        start.mockRejectedValue(new Error(`Refused ${TOKEN}`));
        expect(await order()).toEqual(PLACED);
        const [[reported]] = captureException.mock.calls as [[Error]];
        expect(reported.message).not.toContain(TOKEN);
        expect(reported.cause).toBeUndefined();
    });

    it('passes on a refusal of the order', async () => {
        place.mockImplementation(async () =>
            throwProblem(ProblemCode.CartEmpty, {}),
        );
        const problem = await order().catch(readProblem);
        expect(problem).toEqual({ code: ProblemCode.CartEmpty, values: {} });
        expect(start).not.toHaveBeenCalled();
    });
});
