import type { SubscriberArgs } from '@medusajs/framework';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import listener from '../../../src/subscribers/live/announce.ts';

const { run } = vi.hoisted(() => ({
    run: vi.fn<(options: { input: unknown }) => Promise<void>>(),
}));

vi.mock('../../../src/workflows/live/announce.ts', () => ({
    announce: () => ({ run }),
}));

const order = { orderId: 'order_1' };

beforeEach(() => {
    run.mockReset().mockResolvedValue();
});

describe('what the dashboard hears', () => {
    it.each([
        ['shop.order.received', order, 'order', ['order_1']],
        ['shop.order.waiting', order, 'order', ['order_1']],
        ['shop.order.changed', order, 'order', ['order_1']],
        ['shop.order.picked_up', order, 'order', ['order_1']],
        ['shop.order.ended', order, 'order', ['order_1']],
        [
            'shop.refund.changed',
            { ...order, refundId: 'refund_1' },
            'refund',
            ['order_1', 'refund_1'],
        ],
        [
            'shop.settings.changed',
            { fields: ['delayHours'], group: 'reviews' },
            'settings',
            ['reviews'],
        ],
        [
            'shop.request.received',
            { requestId: 'request_1' },
            'request',
            ['request_1'],
        ],
        [
            'shop.review.received',
            { reviewId: 'review_1' },
            'review',
            ['review_1'],
        ],
    ])('%s: kind and ids', async (name, data, kind, ids) => {
        expect(listener.config.event).toContain(name);
        await listener({
            container: { resolve: vi.fn() },
            event: { data, name },
            pluginOptions: {},
        } as unknown as SubscriberArgs);
        expect(run).toHaveBeenCalledExactlyOnceWith({ input: { ids, kind } });
    });
});
