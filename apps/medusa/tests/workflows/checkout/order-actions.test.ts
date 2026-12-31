import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    OrderState,
    PayMethod,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem, throwProblem } from '~/lib/problem';
import {
    cancelOwnOrder,
    changeOrderWay,
    payOrder,
    settleReturned,
} from '~/workflows/checkout/order-actions';

const calls = vi.hoisted(() => ({
    checkPaymentReturn: vi.fn(),
    askMollie: vi.fn(),
    changeWayOfPaying: vi.fn(),
    readCustomerOrder: vi.fn(),
    readOrderRecord: vi.fn(),
    requireWayThatIsOn: vi.fn(),
    retryPayment: vi.fn(),
    startCancel: vi.fn(),
    startPayment: vi.fn(),
}));

vi.mock('~/modules/system/settings/read', () => ({
    readSettings: async () => ({}),
}));
vi.mock('~/workflows/cart/set-details', () => ({
    requireWayThatIsOn: calls.requireWayThatIsOn,
}));
vi.mock('~/workflows/orders/read/customer-order', () => ({
    readCustomerOrder: calls.readCustomerOrder,
}));
vi.mock('~/workflows/payments/change-way-of-paying', () => ({
    changeWayOfPaying: calls.changeWayOfPaying,
}));
vi.mock('~/workflows/payments/checkout-warning', () => ({
    checkPaymentReturn: calls.checkPaymentReturn,
}));
vi.mock('~/workflows/payments/retry-payment', () => ({
    retryPayment: calls.retryPayment,
}));
vi.mock('~/workflows/payments/settle-payment', () => ({
    askMollie: calls.askMollie,
}));
vi.mock('~/workflows/payments/start-payment', () => ({
    startPayment: () => ({ run: calls.startPayment }),
}));
vi.mock('~/workflows/payments/unpaid-order', () => ({
    answerFor: async (_: unknown, orderId: string, payAddress: string) => ({
        orderId,
        payAddress,
    }),
    isUnpaid: (state: string) =>
        ['waiting_for_payment', 'payment_expired'].includes(state),
}));
vi.mock('~/workflows/place/change-state', () => ({
    readOrderRecord: calls.readOrderRecord,
}));
vi.mock('~/workflows/refunds/cancel-order', () => ({
    startCancel: calls.startCancel,
}));

const scope = {} as MedusaContainer;
const ACTION = {
    actor: { kind: 'guest' },
    channel: 'site',
    key: 'invented-key-1',
    orderId: 'order_1',
} as const;
const ONLINE = {
    ...ACTION,
    cardToken: null,
    expectedOpenCents: 2500,
    method: PayMethod.Ideal,
} as const;
const TIME_OVER = { code: ProblemCode.TimeInvalid, values: {} } as const;

function given(state: OrderState, way: WayToPay = WayToPay.Online): void {
    calls.readOrderRecord.mockResolvedValue({ state, way_to_pay: way });
}

function afterMollie(state: OrderState, isPossible: boolean): void {
    const answer = isPossible
        ? { possible: true }
        : { possible: false, reason: TIME_OVER };
    calls.readCustomerOrder.mockResolvedValue({
        possible: { otherWay: answer, pay: answer },
        state,
    });
}

function toCash() {
    return changeOrderWay(scope, { ...ACTION, way: WayToPay.Cash });
}

beforeEach(() => {
    vi.resetAllMocks();
    calls.startPayment.mockResolvedValue({
        result: { payAddress: 'https://pay.example.test/' },
    });
});

describe('paying', () => {
    it('tries again while the order waits', async () => {
        given(OrderState.WaitingForPayment);
        await payOrder(scope, ONLINE);
        expect(calls.retryPayment).toHaveBeenCalledWith(scope, ONLINE);
        expect(calls.readCustomerOrder).not.toHaveBeenCalled();
    });

    it('online for an order for the shop changes only the way', async () => {
        given(OrderState.Ready, WayToPay.Cash);
        await payOrder(scope, ONLINE);
        expect(calls.changeWayOfPaying).toHaveBeenCalledWith(scope, {
            ...ONLINE,
            way: WayToPay.Online,
        });
    });

    it('a difference of a paid order starts a payment', async () => {
        given(OrderState.Received);
        expect(await payOrder(scope, ONLINE)).toEqual({
            orderId: 'order_1',
            payAddress: 'https://pay.example.test/',
        });
        expect(calls.startPayment).toHaveBeenCalledWith({ input: ONLINE });
        expect(calls.retryPayment).not.toHaveBeenCalled();
    });

    it('refuses a method that is off', async () => {
        given(OrderState.WaitingForPayment);
        calls.requireWayThatIsOn.mockImplementation(() =>
            throwProblem(ProblemCode.PaymentNotPossible, {}),
        );
        await expect(payOrder(scope, ONLINE)).rejects.toThrow();
        expect(calls.retryPayment).not.toHaveBeenCalled();
    });
});

describe.each([
    ['paying again', () => payOrder(scope, ONLINE), calls.retryPayment],
    ['paying in the shop', toCash, calls.changeWayOfPaying],
])('%s for an expired order', (_name, press, work) => {
    beforeEach(() => given(OrderState.PaymentExpired));

    it('goes on when everything can be had', async () => {
        afterMollie(OrderState.PaymentExpired, true);
        await press();
        expect(calls.askMollie).toHaveBeenCalledOnce();
        expect(work).toHaveBeenCalledOnce();
    });

    it('gives the reason that the page shows', async () => {
        afterMollie(OrderState.PaymentExpired, false);
        expect(await press().catch(readProblem)).toEqual(TIME_OVER);
        expect(work).not.toHaveBeenCalled();
    });

    it('asks nothing more when it was paid meanwhile', async () => {
        afterMollie(OrderState.Received, false);
        expect(await press()).toEqual({ orderId: 'order_1', payAddress: null });
        expect(work).not.toHaveBeenCalled();
    });
});

describe('cancelling', () => {
    it('is done by the customer, once', async () => {
        given(OrderState.WaitingForPayment);
        await cancelOwnOrder(scope, ACTION);
        expect(calls.startCancel).toHaveBeenCalledExactlyOnceWith(scope, {
            ...ACTION,
            cause: 'customer',
            reason: '',
        });
        given(OrderState.Cancelled);
        await cancelOwnOrder(scope, ACTION);
        expect(calls.startCancel).toHaveBeenCalledOnce();
    });
});

describe('coming back from Mollie', () => {
    it('never books a payment from a browser failure report', async () => {
        await settleReturned(scope, 'order_1', true);
        expect(calls.askMollie).not.toHaveBeenCalled();
        expect(calls.checkPaymentReturn).toHaveBeenCalledExactlyOnceWith(
            scope,
            'order_1',
            true,
            expect.any(Number),
        );
    });

    it('still shows the order when Mollie gives no answer', async () => {
        calls.askMollie.mockImplementation(async () =>
            throwProblem(ProblemCode.PaymentUnanswered, {}),
        );
        await expect(settleReturned(scope, 'order_1')).resolves.toBeUndefined();
    });

    it('passes on an unknown fault', async () => {
        calls.askMollie.mockRejectedValue(new Error('Invented fault'));
        await expect(settleReturned(scope, 'order_1')).rejects.toThrow();
    });
});
