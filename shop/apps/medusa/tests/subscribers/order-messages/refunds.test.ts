import type { SubscriberArgs } from '@medusajs/framework';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import refunds from '../../../src/subscribers/order-messages/refunds.ts';

const { run } = vi.hoisted(() => ({ run: vi.fn() }));

vi.mock(
    '../../../src/workflows/order-messages/queue-refund-message.ts',
    () => ({ queueRefundMessage: () => ({ run }) }),
);

const container = { resolve: () => ({ error: vi.fn() }) };

function tell(data: object): Promise<void> {
    return refunds({
        container,
        event: { data, name: 'shop.refund.changed' },
        pluginOptions: {},
    } as unknown as SubscriberArgs);
}

beforeEach(() => {
    vi.resetAllMocks();
});

describe('a refund that changed', () => {
    it('starts the message with the order and the refund', async () => {
        const input = { orderId: 'order_1', refundId: 'refrec_1' };
        await tell(input);
        expect(run).toHaveBeenCalledExactlyOnceWith({ input });
    });

    it('lets a fault reach the bus, which tries again', async () => {
        run.mockRejectedValue(new Error('Invented fault'));
        await expect(
            tell({ orderId: 'order_1', refundId: 'refrec_1' }),
        ).rejects.toThrow('Invented fault');
    });

    it('refuses an event without a refund', async () => {
        await expect(tell({ orderId: 'order_1' })).rejects.toThrow();
        expect(run).not.toHaveBeenCalled();
    });
});
