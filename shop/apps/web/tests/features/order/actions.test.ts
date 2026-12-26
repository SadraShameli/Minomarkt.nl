import { ProblemCode } from '@minomarkt/shared/problems';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    askOrder,
    claimReviewQuestion,
    submitPayment,
} from '~/features/order/actions';

const ORDER = { key: 'invented-key-1', number: '1001' };
const PRIVATE_PAGE = '/afrekenen/order-received/1001/?key=invented-key-1';
const PRESS = 'invented-press-1';
const PLACED = {
    address: PRIVATE_PAGE,
    number: '1001',
    orderId: 'order_1',
    payAddress: null,
};

const { doors, readShownOrder } = vi.hoisted(() => ({
    doors: {
        askReviewQuestion: vi.fn(),
        changeWayOfPaying: vi.fn(),
        retryPayment: vi.fn(),
    },
    readShownOrder: vi.fn(),
}));

vi.mock('~/server/shop', () => doors);
vi.mock('~/environment', () => ({
    environment: { SITE_ADDRESS: 'https://shop.example.test' },
}));
vi.mock('~/features/order/order-shown', () => ({
    isShown: (answer: unknown) => typeof answer !== 'string',
    readShownOrder,
}));

const online = {
    cardToken: null,
    key: PRESS,
    method: PayMethod.Ideal,
    order: ORDER,
};

beforeEach(() => {
    vi.resetAllMocks();
});

describe('paying an order', () => {
    it('goes to Mollie', async () => {
        const payAddress = 'https://www.mollie.com/checkout/example';
        doors.retryPayment.mockResolvedValue({ ...PLACED, payAddress });
        await expect(submitPayment(online)).resolves.toEqual({
            next: payAddress,
        });
        expect(doors.retryPayment).toHaveBeenCalledExactlyOnceWith(ORDER, {
            cardToken: null,
            key: PRESS,
            method: PayMethod.Ideal,
        });
    });

    it.each([null, 'https://other.example.test/pay'])(
        'goes to the private page for %s',
        async (payAddress) => {
            doors.retryPayment.mockResolvedValue({ ...PLACED, payAddress });
            await expect(submitPayment(online)).resolves.toEqual({
                next: PRIVATE_PAGE,
            });
        },
    );

    it('confirms paying in the shop without a payment', async () => {
        doors.changeWayOfPaying.mockResolvedValue(PLACED);
        await expect(
            submitPayment({ ...online, method: null }),
        ).resolves.toEqual({ next: PRIVATE_PAGE });
        expect(doors.changeWayOfPaying).toHaveBeenCalledExactlyOnceWith(
            ORDER,
            { key: PRESS, way: WayToPay.Cash },
        );
        expect(doors.retryPayment).not.toHaveBeenCalled();
    });

    it('passes a refusal on', async () => {
        const problem = { code: ProblemCode.PaymentNotPossible, values: {} };
        doors.retryPayment.mockResolvedValue(problem);
        await expect(submitPayment(online)).resolves.toEqual({ problem });
    });

    it('shows the order when Mollie gives no answer', async () => {
        doors.retryPayment.mockResolvedValue({
            code: ProblemCode.PaymentUnanswered,
            values: {},
        });
        await expect(submitPayment(online)).resolves.toEqual({
            next: PRIVATE_PAGE,
        });
    });

    it('sends nothing for a wrong number', async () => {
        const order = { ...ORDER, number: '../cart' };
        await expect(submitPayment({ ...online, order })).resolves.toBeNull();
        await expect(askOrder(order)).resolves.toBeNull();
        await expect(claimReviewQuestion(order)).resolves.toBe(false);
        expect(doors.retryPayment).not.toHaveBeenCalled();
        expect(readShownOrder).not.toHaveBeenCalled();
        expect(doors.askReviewQuestion).not.toHaveBeenCalled();
    });
});

describe('the question of Google', () => {
    it('is asked only after a yes of Medusa', async () => {
        doors.askReviewQuestion.mockResolvedValueOnce({ ask: true });
        await expect(claimReviewQuestion(ORDER)).resolves.toBe(true);
        doors.askReviewQuestion.mockResolvedValueOnce({ ask: false });
        await expect(claimReviewQuestion(ORDER)).resolves.toBe(false);
        doors.askReviewQuestion.mockResolvedValueOnce({
            code: ProblemCode.NotFound,
            values: {},
        });
        await expect(claimReviewQuestion(ORDER)).resolves.toBe(false);
    });
});
