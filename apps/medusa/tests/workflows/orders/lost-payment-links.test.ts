import type { MedusaContainer } from '@medusajs/framework/types';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { subDays, subHours } from 'date-fns';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ORDERS_MODULE } from '~/modules/orders/index';
import { SYSTEM_MODULE } from '~/modules/system/index';
import { sendLostPaymentLinks } from '~/workflows/orders/lost-payment-links';

const calls = vi.hoisted(() => ({
    queue: vi.fn(),
    readAttempts: vi.fn(),
    readMailStart: vi.fn(),
    start: vi.fn(),
}));

vi.mock('~/workflows/messages/mail-start', async (original) => ({
    ...(await original<object>()),
    readMailStart: calls.readMailStart,
}));
vi.mock('~/workflows/payments/attempts', () => ({
    readAttempts: calls.readAttempts,
}));
vi.mock('~/workflows/orders/queue-payment-link', () => ({
    queuePaymentLink: () => ({ run: calls.queue }),
    startByLink: calls.start,
}));

const AT = subHours(new Date(), 1);

const listMessages = vi.fn();
const listOrderRecords = vi.fn();

const PARTS: Readonly<Record<string, unknown>> = {
    [ORDERS_MODULE]: { listOrderRecords },
    [SYSTEM_MODULE]: { listMessages },
};

const scope = {
    resolve: (name: string) => PARTS[name],
} as unknown as MedusaContainer;

function entered(orderId: string, placedAt = AT) {
    return { created_at: AT, order_id: orderId, placed_at: placedAt };
}

beforeEach(() => {
    vi.resetAllMocks();
    calls.readMailStart.mockResolvedValue(subDays(new Date(), 7));
    calls.readAttempts.mockResolvedValue([
        { id: 'molpay_second' },
        { id: 'molpay_first' },
    ]);
    listMessages.mockResolvedValue([]);
    listOrderRecords.mockResolvedValue([entered('order_1')]);
});

describe('the link of an order that staff entered', () => {
    it('is sent after all, with the key of entering', async () => {
        expect(await sendLostPaymentLinks(scope)).toBe(1);
        expect(listOrderRecords).toHaveBeenCalledWith(
            expect.objectContaining({
                channel: Channel.Dashboard,
                state: OrderState.WaitingForPayment,
                way_to_pay: WayToPay.Online,
            }),
        );
        expect(calls.start).not.toHaveBeenCalled();
        expect(calls.queue).toHaveBeenCalledExactlyOnceWith({
            input: {
                attemptId: 'molpay_first',
                isChange: false,
                orderId: 'order_1',
            },
        });
    });

    it('starts the payment first when that was not reached', async () => {
        calls.readAttempts
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([{ id: 'molpay_new' }]);
        await sendLostPaymentLinks(scope);
        expect(calls.start).toHaveBeenCalledOnce();
        expect(calls.queue).toHaveBeenCalledOnce();
    });

    it('is not sent a second time', async () => {
        listMessages.mockResolvedValue([{ subject: 'order:order_1' }]);
        expect(await sendLostPaymentLinks(scope)).toBe(0);
        expect(calls.queue).not.toHaveBeenCalled();
    });

    it('is not sent for an order from the old shop', async () => {
        listOrderRecords.mockResolvedValue([
            entered('order_1', subDays(AT, 2)),
        ]);
        expect(await sendLostPaymentLinks(scope)).toBe(0);
    });

    it('is not looked for while the mail is off', async () => {
        calls.readMailStart.mockResolvedValue(null);
        expect(await sendLostPaymentLinks(scope)).toBe(0);
        expect(listOrderRecords).not.toHaveBeenCalled();
    });
});
