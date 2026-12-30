import type { MedusaContainer } from '@medusajs/framework/types';
import { CheckoutIssue } from '@minomarkt/emails/lib/alerts';
import { captureError } from '@minomarkt/observability/logger';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { PaymentState, PayMethod } from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { sendAlerts } from '~/workflows/orders/alerts';
import {
    checkoutIssue,
    checkPaymentReturn,
    planCheckoutWarnings,
    warnAboutCardForm,
    warnDuringCheckout,
} from '~/workflows/payments/checkout-warning';

import { ORDER } from './pretend-payments';

const { raise, readAttempts, readOrderRecord } = vi.hoisted(() => ({
    raise: vi.fn(),
    readAttempts: vi.fn(),
    readOrderRecord: vi.fn(),
}));

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));
vi.mock('~/workflows/payments/attempts', () => ({ readAttempts }));
vi.mock('~/workflows/place/change-state', () => ({ readOrderRecord }));
vi.mock('~/workflows/orders/alerts', () => ({ sendAlerts: vi.fn() }));
vi.mock('~/workflows/messages/person-message', () => ({
    SubjectType: { Order: 'order' },
}));
vi.mock('~/workflows/messages/raise-alert', () => ({
    dashboardKey: (_: string, subject: object) => JSON.stringify(subject),
    raiseAlertAlone: () => ({ run: raise }),
}));

const now = new Date('2027-01-09T12:05:00Z');
const open = {
    created_at: ORDER.placed_at,
    method: PayMethod.Ideal,
    paid_at: null,
    pay_address: 'https://bank.example.test/pay?token=invented',
    state: PaymentState.Open,
};
const listMessages = vi.fn();
const listOrderRecords = vi.fn();
const scope = {
    resolve: () => ({ listMessages, listOrderRecords }),
} as unknown as MedusaContainer;

beforeEach(() => {
    vi.resetAllMocks();
    listMessages.mockResolvedValue([]);
    listOrderRecords.mockResolvedValue([ORDER]);
    readOrderRecord.mockResolvedValue(ORDER);
    readAttempts.mockResolvedValue([open]);
});

describe('checkout warnings', () => {
    it('waits five minutes and includes a reopened cart', () => {
        expect(checkoutIssue([open], new Date(now.getTime() - 1))).toBeNull();
        expect(checkoutIssue([open], now)).toBe(CheckoutIssue.Unpaid);
        const replaced = { ...open, state: PaymentState.Replaced };
        expect(checkoutIssue([replaced], now)).toBe(CheckoutIssue.Unpaid);
        expect(checkoutIssue([{ ...replaced, paid_at: now }], now)).toBeNull();
    });

    it('excludes paid, pending and recently retried orders', () => {
        const paid = { ...open, state: PaymentState.Paid };
        const pending = { ...open, state: PaymentState.Pending };
        expect(checkoutIssue([open, paid], now)).toBeNull();
        expect(checkoutIssue([pending], now)).toBeNull();
        expect(
            checkoutIssue([{ ...open, created_at: now }, open], now),
        ).toBeNull();
    });

    it('flags an invalid link before the unpaid threshold', () => {
        const bad = { ...open, created_at: now, pay_address: 'javascript:1' };
        expect(checkoutIssue([bad], now)).toBe(CheckoutIssue.Redirect);
    });

    it('queues once without leaking the payment link', async () => {
        const work = await planCheckoutWarnings(scope, now);
        expect(listOrderRecords).toHaveBeenCalledWith(
            expect.objectContaining({ channel: 'site', way_to_pay: 'online' }),
            expect.anything(),
        );
        for (const check of work) {
            await check();
            listMessages.mockResolvedValue([{ id: 'msg_1' }]);
            await check();
        }
        expect(sendAlerts).toHaveBeenCalledOnce();
        expect(vi.mocked(sendAlerts).mock.calls[0]).toMatchObject([
            scope,
            [
                {
                    kind: AlertKind.PaymentCheck,
                    values: {
                        checkout: {
                            issue: CheckoutIssue.Unpaid,
                            method: 'ideal',
                        },
                    },
                },
            ],
        ]);
        expect(captureError).toHaveBeenCalledOnce();
        expect(JSON.stringify(vi.mocked(sendAlerts).mock.calls)).not.toContain(
            'token=',
        );
    });

    it('detects an order left without any attempt', async () => {
        readAttempts.mockResolvedValue([]);
        for (const work of await planCheckoutWarnings(scope, now)) {
            await work();
        }
        expect(sendAlerts).toHaveBeenCalledOnce();
        expect(vi.mocked(sendAlerts).mock.calls[0]).toMatchObject([
            scope,
            [
                {
                    values: {
                        checkout: { issue: CheckoutIssue.Start, method: null },
                    },
                },
            ],
        ]);
    });

    it('accepts a failed navigation only on an open payment', async () => {
        readAttempts.mockResolvedValueOnce([{ ...open, state: 'paid' }]);
        await checkPaymentReturn(scope, ORDER.order_id, true, now.getTime());
        expect(sendAlerts).not.toHaveBeenCalled();
        await checkPaymentReturn(scope, ORDER.order_id, true, now.getTime());
        expect(sendAlerts).toHaveBeenCalledOnce();
    });

    it('detects silent immediate returns', async () => {
        const start = new Date(open.created_at).getTime();
        await checkPaymentReturn(scope, ORDER.order_id, false, start + 3001);
        expect(sendAlerts).not.toHaveBeenCalled();
        await checkPaymentReturn(scope, ORDER.order_id, false, start + 1000);
        expect(sendAlerts).toHaveBeenCalledOnce();
        expect(vi.mocked(sendAlerts).mock.calls[0]).toMatchObject([
            scope,
            [
                {
                    values: {
                        checkout: {
                            issue: CheckoutIssue.EarlyReturn,
                            method: PayMethod.Ideal,
                        },
                    },
                },
            ],
        ]);
    });

    it('does not turn a queue outage into a second payment', async () => {
        vi.mocked(sendAlerts).mockRejectedValueOnce(new Error('offline'));
        await warnDuringCheckout(scope, {
            orderId: ORDER.order_id,
            issue: CheckoutIssue.Start,
            method: PayMethod.Ideal,
        });
        expect(captureError).toHaveBeenCalledTimes(2);
    });

    it('groups card outages before an order exists', async () => {
        await warnAboutCardForm(scope);
        listMessages.mockResolvedValue([{ id: 'msg_1' }]);
        await warnAboutCardForm(scope);
        expect(raise).toHaveBeenCalledOnce();
        expect(captureError).toHaveBeenCalledOnce();
    });
});
