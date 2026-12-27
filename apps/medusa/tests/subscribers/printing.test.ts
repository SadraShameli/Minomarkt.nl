import type { SubscriberArgs } from '@medusajs/framework';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import listener from '~/subscribers/printing';

const calls = vi.hoisted(() => ({
    cancelJobsOfOrder: vi.fn(),
    cancelUnprinted: vi.fn(),
    mailReceipt: vi.fn(),
    makeRefundReceipt: vi.fn(),
    printFirst: vi.fn(),
    stopChangedJobs: vi.fn(),
}));

vi.mock('~/workflows/documents/receipt-mail', () => ({
    mailReceipt: calls.mailReceipt,
    makeRefundReceipt: calls.makeRefundReceipt,
}));
vi.mock('~/workflows/printing/handle-print-job', () => ({
    cancelJobsOfOrder: calls.cancelJobsOfOrder,
    cancelUnprinted: calls.cancelUnprinted,
    stopChangedJobs: calls.stopChangedJobs,
}));
vi.mock('~/workflows/printing/print-receipt', () => ({
    printFirst: calls.printFirst,
}));

const container = {};

beforeEach(() => {
    vi.resetAllMocks();
});

describe('the receipts of an order', () => {
    it.each([
        ['shop.order.received', ['printFirst']],
        ['shop.order.changed', ['stopChangedJobs']],
        ['shop.order.picked_up', ['cancelUnprinted', 'mailReceipt']],
        ['shop.order.ended', ['cancelJobsOfOrder']],
        ['shop.refund.changed', ['makeRefundReceipt']],
    ])('follow %s', async (name, wanted) => {
        await listener({
            container,
            event: { data: { orderId: 'order_1', refundId: 'ref_1' }, name },
        } as unknown as SubscriberArgs);
        const started = Object.entries(calls)
            .filter(([, call]) => call.mock.calls.length > 0)
            .map(([work]) => work);
        expect(started).toEqual(wanted);
        for (const call of Object.values(calls)) {
            for (const given of call.mock.calls) {
                expect(given.slice(0, 2)).toEqual([container, 'order_1']);
            }
        }
    });

    it('makes the receipt of the refund itself', async () => {
        await listener({
            container,
            event: {
                data: { orderId: 'order_1', refundId: 'ref_1' },
                name: 'shop.refund.changed',
            },
        } as unknown as SubscriberArgs);
        expect(calls.makeRefundReceipt).toHaveBeenCalledExactlyOnceWith(
            container,
            'order_1',
            'ref_1',
        );
    });
});
