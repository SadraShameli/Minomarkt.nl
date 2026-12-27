import { ProblemCode } from '@minomarkt/shared/problems';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    cancelWithoutScripts,
    changeWithoutScripts,
    claimReviewQuestion,
    submitCancel,
    submitChange,
    submitPayment,
    submitWithdrawal,
} from '~/features/order/actions';
import { askOrder } from '~/features/order/ask-order';
import { AfterPress } from '~/features/order/press-answer';

const ORDER = { key: 'invented-key-1', number: '1001' };
const PRIVATE_PAGE = '/afrekenen/bestelling-ontvangen/1001/?key=invented-key-1';
const PRESS = 'invented-press-1';
const PLACED = {
    address: PRIVATE_PAGE,
    number: '1001',
    orderId: 'order_1',
    payAddress: null,
};

const { cookie, doors, readShownOrder, redirect } = vi.hoisted(() => ({
    redirect: vi.fn(),
    cookie: { keepCart: vi.fn(), readCartOfVisitor: vi.fn() },
    doors: {
        askReviewQuestion: vi.fn(),
        askWithdrawal: vi.fn(),
        cancelOrder: vi.fn(),
        changeWayOfPaying: vi.fn(),
        reopenCart: vi.fn(),
        retryPayment: vi.fn(),
    },
    readShownOrder: vi.fn(),
}));

vi.mock('next/navigation', () => ({ redirect }));
vi.mock('~/server/shop', () => doors);
vi.mock('~/features/cart/server/cart-cookie', () => cookie);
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

function form(): FormData {
    const sent = new FormData();
    sent.set('key', ORDER.key);
    sent.set('number', ORDER.number);
    return sent;
}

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
        expect(doors.changeWayOfPaying).toHaveBeenCalledExactlyOnceWith(ORDER, {
            key: PRESS,
            way: WayToPay.Cash,
        });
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

describe('changing an order', () => {
    const press = { key: PRESS, order: ORDER };
    const CART = { count: 1 };
    const lookAgain = { after: AfterPress.LookAgain };

    beforeEach(() => {
        cookie.readCartOfVisitor.mockResolvedValue(null);
    });

    it('goes to the cart with everything of the order', async () => {
        cookie.readCartOfVisitor.mockResolvedValue({
            id: 'cart_other',
            keptUntil: 0,
        });
        doors.reopenCart.mockResolvedValue({
            cart: CART,
            cartId: 'cart_new',
            lines: [],
        });
        await expect(submitChange(press)).resolves.toEqual({
            after: AfterPress.ToCart,
        });
        expect(doors.reopenCart).toHaveBeenCalledExactlyOnceWith(ORDER, {
            cancelsOrder: true,
            cartId: 'cart_other',
            key: PRESS,
        });
        expect(cookie.keepCart).toHaveBeenCalledExactlyOnceWith(
            'cart_new',
            CART,
        );
    });

    it('shows the order when it was paid meanwhile', async () => {
        doors.reopenCart.mockResolvedValue({ number: '1001' });
        await expect(submitChange(press)).resolves.toEqual(lookAgain);
        expect(cookie.keepCart).not.toHaveBeenCalled();
    });

    it('keeps the cart when the shop refuses', async () => {
        doors.reopenCart.mockResolvedValue({
            code: ProblemCode.PaymentUnanswered,
            values: {},
        });
        const text: unknown = expect.stringContaining('nog gecontroleerd');
        await expect(submitChange(press)).resolves.toMatchObject({
            after: AfterPress.Stay,
            text,
        });
        expect(cookie.keepCart).not.toHaveBeenCalled();
    });

    it('goes to the cart without scripts too', async () => {
        doors.reopenCart.mockResolvedValue({
            cart: CART,
            cartId: 'cart_new',
            lines: [],
        });
        await changeWithoutScripts(null, form());
        expect(redirect).toHaveBeenCalledExactlyOnceWith('/winkelmandje/');
    });

    it('stays on the page without scripts when the shop refuses', async () => {
        const problem = {
            code: ProblemCode.PaymentUnanswered,
            values: {},
        };
        doors.reopenCart.mockResolvedValue(problem);
        await expect(changeWithoutScripts(null, form())).resolves.toMatchObject(
            { after: AfterPress.Stay },
        );
        expect(redirect).not.toHaveBeenCalled();
    });

    it('cancels without scripts', async () => {
        doors.cancelOrder.mockResolvedValue({ number: '1001' });
        await expect(cancelWithoutScripts(null, form())).resolves.toEqual(
            lookAgain,
        );
        const key: unknown = expect.stringMatching(/.{8,}/);
        expect(doors.cancelOrder).toHaveBeenCalledExactlyOnceWith(ORDER, {
            key,
        });
    });

    it.each([
        ['cancelling', submitCancel, doors.cancelOrder],
        ['withdrawing', submitWithdrawal, doors.askWithdrawal],
    ])(
        'shows the new state after %s, also when it is too late',
        async (_, submit, door) => {
            door.mockResolvedValueOnce({ number: '1001' });
            await expect(submit(press)).resolves.toEqual(lookAgain);
            door.mockResolvedValueOnce({
                code: ProblemCode.NotPossibleNow,
                values: { at: null, person: null, state: null },
            });
            await expect(submit(press)).resolves.toEqual(lookAgain);
            expect(door).toHaveBeenCalledWith(ORDER, { key: PRESS });
        },
    );
});
