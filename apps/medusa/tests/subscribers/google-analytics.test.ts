import type { SubscriberArgs } from '@medusajs/framework';
import { expect, it, vi } from 'vitest';

import googleAnalytics from '~/outside-copies/google-analytics';
import listener from '~/subscribers/google-analytics';
import { orderEventSubject } from '~/workflows/measuring/send-order-event';

const { sendOutsideCopy } = vi.hoisted(() => ({ sendOutsideCopy: vi.fn() }));

vi.mock('~/lib/outside-copy', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    sendOutsideCopy,
}));

const container = {};

it.each([
    ['shop.order.received', 'order_placed'],
    ['shop.order.waiting', 'order_placed'],
    ['shop.order.picked_up', 'purchase'],
] as const)('after %s Google hears "%s"', async (name, event) => {
    await listener({
        container,
        event: { data: { orderId: 'order_1' }, name },
    } as unknown as SubscriberArgs);
    expect(sendOutsideCopy).toHaveBeenLastCalledWith(
        container,
        googleAnalytics,
        orderEventSubject({ event, orderId: 'order_1' }),
    );
});
