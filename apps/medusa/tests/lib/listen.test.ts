import type { SubscriberArgs } from '@medusajs/framework';
import { ShopEvent } from '@minomarkt/shared/events';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';

import { FinderJob, listen } from '~/lib/listen';

const logger = { error: vi.fn() };

function start(name: string, data: unknown): SubscriberArgs {
    return {
        event: { name, data },
        container: { resolve: () => logger },
        pluginOptions: {},
    } as unknown as SubscriberArgs;
}

const orderReceived = start(ShopEvent.OrderReceived, { orderId: 'order_1' });

describe('listen', () => {
    it('gives the event, its checked content and the scope', async () => {
        const handler = vi.fn();
        const listener = listen(
            ShopEvent.OrderReceived,
            'printing/order-received',
            handler,
            { foundBy: { none: 'invented reason' } },
        );
        await listener(orderReceived);
        expect(handler).toHaveBeenCalledExactlyOnceWith({
            event: ShopEvent.OrderReceived,
            content: { orderId: 'order_1' },
            scope: orderReceived.container,
        });
    });

    it('does its work once when a unique key guards it', async () => {
        const jobs = new Map<string, string>();
        const listener = listen(
            ShopEvent.OrderReceived,
            'printing/order-received',
            async ({ content }) => {
                const key = `receipt:${content.orderId}`;
                if (!jobs.has(key)) {
                    jobs.set(key, content.orderId);
                }
            },
            { foundBy: { none: 'invented reason' } },
        );
        await listener(orderReceived);
        await listener(orderReceived);
        expect([...jobs]).toEqual([['receipt:order_1', 'order_1']]);
    });

    it('carries its own name, so equal file names never meet', () => {
        const work = vi.fn();
        const net = { foundBy: FinderJob.OutsideCopies };
        const event = ShopEvent.OrderPickedUp;
        const brevo = listen(event, 'brevo/picked-up', work, net);
        const google = listen(event, 'google-analytics/picked-up', work, net);
        expect(brevo.name).toBe('brevo/picked-up');
        expect(google.name).toBe('google-analytics/picked-up');
    });

    it('hears several events and says which one came', async () => {
        const heard: string[] = [];
        const listener = listen(
            [ShopEvent.OrderReceived, ShopEvent.RefundChanged],
            'telegram/order-card',
            async (work) => {
                expectTypeOf(work.content.orderId).toEqualTypeOf<string>();
                heard.push(work.event);
            },
            { foundBy: FinderJob.OrderAlerts },
        );
        expect(listener.config).toEqual({
            event: [ShopEvent.OrderReceived, ShopEvent.RefundChanged],
        });
        await listener(orderReceived);
        await listener(
            start(ShopEvent.RefundChanged, {
                orderId: 'order_1',
                refundId: 'refund_1',
            }),
        );
        expect(heard).toEqual([
            ShopEvent.OrderReceived,
            ShopEvent.RefundChanged,
        ]);
    });

    it('passes the content of an event of Medusa on unchecked', async () => {
        const handler = vi.fn();
        const listener = listen(
            'product.created',
            'catalogue/changed',
            handler,
            {
                foundBy: FinderJob.OutsideCopies,
            },
        );
        await listener(start('product.created', { id: 'prod_1' }));
        expect(handler).toHaveBeenCalledWith(
            expect.objectContaining({ content: { id: 'prod_1' } }),
        );
    });

    it('refuses wrong content before the work starts', async () => {
        const handler = vi.fn();
        const listener = listen(
            ShopEvent.OrderReceived,
            'printing/order-received',
            handler,
            { foundBy: { none: 'invented reason' } },
        );
        await expect(
            listener(start(ShopEvent.OrderReceived, { id: 'order_1' })),
        ).rejects.toThrow();
        expect(handler).not.toHaveBeenCalled();
    });

    it('refuses an event it does not listen to', async () => {
        const handler = vi.fn();
        const listener = listen(
            ShopEvent.OrderReceived,
            'printing/order-received',
            handler,
            { foundBy: { none: 'invented reason' } },
        );
        await expect(
            listener(start('product.created', { id: 'prod_1' })),
        ).rejects.toThrow('does not listen to product.created');
        expect(handler).not.toHaveBeenCalled();
    });

    it.each([
        [FinderJob.SyncPayments, 'The job sync-payments finds'],
        [{ none: 'the person asks again' }, 'the person asks again'],
    ])('lets a fault reach the bus and names the net', async (net, text) => {
        const fault = new Error('invented fault');
        const listener = listen(
            ShopEvent.MollieMessage,
            'payments/mollie-message',
            async () => {
                throw fault;
            },
            { foundBy: net },
        );
        const message = start(ShopEvent.MollieMessage, { messageId: 'msg_1' });
        await expect(listener(message)).rejects.toBe(fault);
        expect(logger.error).toHaveBeenLastCalledWith(
            expect.stringContaining(text),
        );
    });
});
