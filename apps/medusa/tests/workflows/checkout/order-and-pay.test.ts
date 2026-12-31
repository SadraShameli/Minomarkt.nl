import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { PlaceOrderInput } from '@minomarkt/shared/shapes/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem, throwProblem } from '~/lib/problem';
import { orderAndPay } from '~/workflows/checkout/order-and-pay';

const { captureError, place, settle, start, warn } = vi.hoisted(() => ({
    captureError: vi.fn(),
    place: vi.fn(),
    settle: vi.fn(),
    start: vi.fn(),
    warn: vi.fn(),
}));

vi.mock('@minomarkt/observability/logger', () => ({ captureError }));
vi.mock('~/workflows/place/place-order', () => ({
    placeOrder: place,
}));
vi.mock('~/workflows/payments/checkout-warning', () => ({
    warnDuringCheckout: warn,
}));
vi.mock('~/workflows/payments/settle-payment', () => ({
    settlePayment: settle,
}));
vi.mock('~/workflows/payments/start-payment', () => ({
    startPayment: () => ({ run: start }),
}));

const TOKEN = 'tkn_invented';
const PLACED = {
    address: '/afrekenen/bestelling-ontvangen/1042/?code=invented',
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
    language: 'nl',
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
    place.mockResolvedValue({ ...PLACED, mustStartPayment: true });
    start.mockResolvedValue({
        result: {
            attemptId: 'molpay_1',
            payAddress: 'https://pay.example.test/',
        },
    });
});

describe('ordering and paying', () => {
    it('gives the card token to the payment and nowhere else', async () => {
        expect(await order()).toEqual({
            ...PLACED,
            payAddress: 'https://pay.example.test/',
        });
        expect(JSON.stringify(place.mock.calls)).not.toContain(TOKEN);
        expect(start).toHaveBeenCalledExactlyOnceWith({
            input: {
                actor: INPUT.actor,
                cardToken: TOKEN,
                channel: 'site',
                key: 'invented-key-1',
                language: INPUT.language,
                method: 'creditcard',
                orderId: 'order_1',
                placedForCents: INPUT.expectedTotalCents,
            },
        });
    });

    it('returns to the order for a replay in another language', async () => {
        start.mockResolvedValue({
            result: {
                attemptId: 'molpay_1',
                differentLanguage: true,
                payAddress: 'https://pay.example.test/',
                state: 'open',
            },
        });
        expect(await order()).toEqual(PLACED);
        expect(warn).not.toHaveBeenCalled();
        expect(start).toHaveBeenCalledOnce();
    });

    it('starts no payment when there is one, or none is due', async () => {
        place.mockResolvedValue({ ...PLACED, mustStartPayment: false });
        expect(await order()).toEqual(PLACED);
        expect(start).not.toHaveBeenCalled();
    });

    it.each([ProblemCode.PaymentUnanswered, ProblemCode.PaymentNotPossible])(
        'gives the order when its payment ends in %s',
        async (code) => {
            start.mockImplementation(async () => throwProblem(code, {}));
            expect(await order()).toEqual(PLACED);
            expect(warn).toHaveBeenCalledExactlyOnceWith(
                {},
                {
                    issue: 'start',
                    method: INPUT.method,
                    orderId: PLACED.orderId,
                },
            );
            expect(captureError).not.toHaveBeenCalled();
        },
    );

    it.each([null, 'http://bank.example.test/'])(
        'reports an open payment without a usable link (%s)',
        async (payAddress) => {
            start.mockResolvedValue({ result: { state: 'open', payAddress } });
            expect(await order()).toEqual(PLACED);
            expect(warn).toHaveBeenCalledExactlyOnceWith(
                {},
                {
                    issue: 'redirect',
                    method: INPUT.method,
                    orderId: PLACED.orderId,
                },
            );
        },
    );

    it.each(['pending', 'paid'])('allows %s without a link', async (state) => {
        start.mockResolvedValue({
            result: { state, attemptId: 'molpay_1', payAddress: null },
        });
        expect(await order()).toEqual(PLACED);
        if (state === 'paid') {
            expect(settle).toHaveBeenCalledExactlyOnceWith(
                {},
                {
                    orderId: PLACED.orderId,
                    paymentId: 'molpay_1',
                },
            );
        } else {
            expect(settle).not.toHaveBeenCalled();
        }
        expect(warn).not.toHaveBeenCalled();
    });

    it('reports an unknown fault without what it holds', async () => {
        start.mockRejectedValue(new Error(`Refused ${TOKEN}`));
        expect(await order()).toEqual(PLACED);
        const [[reported]] = captureError.mock.calls as [[Error]];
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
