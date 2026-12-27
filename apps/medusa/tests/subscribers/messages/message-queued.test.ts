import type { SubscriberArgs } from '@medusajs/framework';
import { expect, it, vi } from 'vitest';

import listener, { config } from '~/subscribers/messages/message-queued';

const { run } = vi.hoisted(() => ({ run: vi.fn() }));

vi.mock('~/workflows/messages/send-message', () => ({
    sendOneMessage: run,
}));

const container = {};

it('sends the message that was queued', async () => {
    await listener({
        container,
        event: { data: { messageId: 'msg_1' }, name: 'shop.message.queued' },
        pluginOptions: {},
    } as unknown as SubscriberArgs);
    expect(config).toEqual({ event: ['shop.message.queued'] });
    expect(run).toHaveBeenCalledExactlyOnceWith(container, {
        messageId: 'msg_1',
    });
});
