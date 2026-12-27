import type { SubscriberArgs } from '@medusajs/framework';
import { captureError } from '@minomarkt/observability/logger';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';

import { listen } from '~/lib/listen';
import { throwProblem } from '~/lib/problem';

const { withoutCaller } = vi.hoisted(() => ({
    withoutCaller: vi.fn((work: () => unknown) => work()),
}));

vi.mock('@minomarkt/observability/caller', () => ({ withoutCaller }));
vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));

function start(name: string, data: unknown): SubscriberArgs {
    return {
        event: { name, data },
        container: {},
        pluginOptions: {},
    } as unknown as SubscriberArgs;
}

const orderReceived = start(ShopEvent.OrderReceived, { orderId: 'order_1' });

beforeEach(() => {
    vi.mocked(captureError).mockClear();
    withoutCaller.mockClear();
});

describe('listen', () => {
    it('gives the event, its checked content and the scope', async () => {
        const handler = vi.fn();
        const listener = listen(
            ShopEvent.OrderReceived,
            'printing/order-received',
            handler,
        );
        await listener(orderReceived);
        expect(handler).toHaveBeenCalledExactlyOnceWith({
            event: ShopEvent.OrderReceived,
            content: { orderId: 'order_1' },
            scope: orderReceived.container,
        });
        expect(withoutCaller).toHaveBeenCalledOnce();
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
        );
        await listener(orderReceived);
        await listener(orderReceived);
        expect([...jobs]).toEqual([['receipt:order_1', 'order_1']]);
    });

    it('carries its own name, so equal file names never meet', () => {
        const work = vi.fn();
        const event = ShopEvent.OrderPickedUp;
        const brevo = listen(event, 'brevo/picked-up', work);
        const google = listen(event, 'google-analytics/picked-up', work);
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
        );
        await expect(
            listener(start('product.created', { id: 'prod_1' })),
        ).rejects.toThrow('does not listen to product.created');
        expect(handler).not.toHaveBeenCalled();
    });

    it('reports a fault and lets it reach the bus, which tries again', async () => {
        const fault = new Error('invented fault');
        const listener = listen(
            ShopEvent.MollieMessage,
            'payments/mollie-message',
            async () => {
                throw fault;
            },
        );
        const message = start(ShopEvent.MollieMessage, { messageId: 'msg_1' });
        await expect(listener(message)).rejects.toBe(fault);
        expect(captureError).toHaveBeenCalledExactlyOnceWith(fault, {
            tag: 'listener payments/mollie-message',
        });
    });

    it('reports no refusal of our own, such as a busy order', async () => {
        const listener = listen(
            ShopEvent.OrderReceived,
            'printing/order-received',
            async () => throwProblem(ProblemCode.Busy, {}),
        );
        await expect(listener(orderReceived)).rejects.toBeDefined();
        expect(captureError).not.toHaveBeenCalled();
    });
});
