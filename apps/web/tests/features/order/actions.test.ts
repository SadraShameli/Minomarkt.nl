import { ProblemCode } from '@minomarkt/shared/problems';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    cancelWithoutScripts,
    changeWithoutScripts,
    claimReviewQuestion,
    reportPaymentRedirect,
    submitCancel,
    submitChange,
    submitPayment,
} from '~/features/order/actions';
import { AfterPress } from '~/features/order/press-answer';

const ORDER = { key: 'invented-key-1', number: '1001' };
const PRIVATE_PAGE =
    '/afrekenen/bestelling-ontvangen/1001/?code=invented-key-1';
const PRESS = 'invented-press-1';
const PLACED = {
    address: PRIVATE_PAGE,
    number: '1001',
    orderId: 'order_1',
    payAddress: null,
};

const { cookie, doors, passMessages, readSession, redirect } = vi.hoisted(
    () => ({
        passMessages: vi.fn(),
        redirect: vi.fn(),
        cookie: { keepCart: vi.fn(), readCartOfVisitor: vi.fn() },
        doors: {
            askReviewQuestion: vi.fn(),
            cancelOrder: vi.fn(),
            changeWayOfPaying: vi.fn(),
            readCustomer: vi.fn(),
            reopenCart: vi.fn(),
            retryPayment: vi.fn(),
            settlePayment: vi.fn(),
        },
        readSession: vi.fn(),
    }),
);

vi.mock('next/navigation', () => ({ redirect }));
vi.mock('~/components/messages/pass-messages', () => ({
    passMessages,
    PassedFor: { NextVisit: 600 },
}));
vi.mock('~/server/session', () => ({ readSession }));
vi.mock('~/server/shop', () => doors);
vi.mock('~/features/cart/server/cart-cookie', () => cookie);
vi.mock('~/environment', () => ({
    environment: { SITE_ADDRESS: 'https://shop.example.test' },
}));

const online = {
    cardToken: null,
    expectedOpenCents: 2500,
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
            expectedOpenCents: 2500,
            key: PRESS,
            method: PayMethod.Ideal,
        });
    });

    it.each(Object.values(PayMethod))(
        'retries %s at the destination returned by the shop',
        async (method) => {
            const payAddress = `https://${method}.example.test/retry`;
            doors.retryPayment.mockResolvedValue({ ...PLACED, payAddress });
            const sent = { ...online, method, payAddress: 'javascript:1' };
            await expect(submitPayment(sent)).resolves.toEqual({
                next: payAddress,
            });
            expect(doors.retryPayment.mock.lastCall?.[1]).not.toHaveProperty(
                'payAddress',
            );
        },
    );

    it.each([null, 'http://other.example.test/pay'])(
        'goes to the private page for %s',
        async (payAddress) => {
            doors.retryPayment.mockResolvedValue({ ...PLACED, payAddress });
            await expect(submitPayment(online)).resolves.toEqual({
                next: PRIVATE_PAGE,
            });
        },
    );

    it('reports a blocked redirect for the accessed order only', async () => {
        doors.settlePayment.mockResolvedValue({ number: ORDER.number });
        await reportPaymentRedirect({ ...ORDER, number: 'invalid' });
        await reportPaymentRedirect(ORDER);
        expect(doors.settlePayment).toHaveBeenCalledExactlyOnceWith(
            ORDER,
            true,
        );
    });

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
        await expect(claimReviewQuestion(order)).resolves.toBe(false);
        expect(doors.retryPayment).not.toHaveBeenCalled();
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
    const press = { key: PRESS, order: ORDER, owner: null };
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
        expect(passMessages).toHaveBeenCalledExactlyOnceWith(
            [
                {
                    kind: 'info',
                    text: 'Je vorige bestelling is geannuleerd. Reken opnieuw af om te bestellen.',
                },
            ],
            600,
        );
    });

    it('does nothing for another customer than that of the page', async () => {
        readSession.mockResolvedValue('invented-token');
        doors.readCustomer.mockResolvedValue({ customer: { id: 'cus_1' } });
        const other = { ...press, owner: 'cus_2' };
        const refused = {
            after: AfterPress.Stay,
            isUnknown: false,
            text: 'Je bent intussen met een ander account ingelogd. Er is niets opgeslagen.',
        };
        await expect(submitChange(other)).resolves.toEqual(refused);
        await expect(submitCancel(other)).resolves.toEqual(refused);
        const sent = form();
        sent.set('owner', 'cus_2');
        await expect(changeWithoutScripts(null, sent)).resolves.toEqual(
            refused,
        );
        expect(doors.reopenCart).not.toHaveBeenCalled();
        expect(doors.cancelOrder).not.toHaveBeenCalled();
        expect(cookie.keepCart).not.toHaveBeenCalled();
    });

    it('shows the order when it was paid meanwhile', async () => {
        doors.reopenCart.mockResolvedValue({ number: '1001' });
        await expect(submitChange(press)).resolves.toEqual(lookAgain);
        expect(cookie.keepCart).not.toHaveBeenCalled();
        expect(passMessages).not.toHaveBeenCalled();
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

    it('shows the new state after cancelling, also when it is too late', async () => {
        doors.cancelOrder.mockResolvedValueOnce({ number: '1001' });
        await expect(submitCancel(press)).resolves.toEqual(lookAgain);
        doors.cancelOrder.mockResolvedValueOnce({
            code: ProblemCode.NotPossibleNow,
            values: { at: null, person: null, state: null },
        });
        await expect(submitCancel(press)).resolves.toEqual(lookAgain);
        expect(doors.cancelOrder).toHaveBeenCalledWith(ORDER, { key: PRESS });
    });
});
