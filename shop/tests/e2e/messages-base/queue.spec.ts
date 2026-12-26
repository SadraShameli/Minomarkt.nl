import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { z } from 'zod';

import { expect, test } from '../fixtures/shop.ts';
import { openStore } from '../fixtures/store.ts';

const Order = z.object({
    contact: z.object({ email: z.string().nullable(), phone: z.string() }),
});

test('guest without an address: the SMS is queued', async ({
    messages,
    playwright,
    staffPage,
}) => {
    const store = await openStore(playwright);
    const { number, orderId, payAddress } = await store.order();
    await store.close();
    expect(payAddress).toBeNull();
    const answer = await staffPage.request.get(
        `/admin/shop/orders/${orderId}`,
    );
    const { contact } = Order.parse(await answer.json());
    expect(contact.email).toBeNull();
    const { text } = await messages.waitFor({
        channel: MessageChannel.Sms,
        kind: MessageKind.OrderConfirmedSms,
        receiver: contact.phone,
    });
    expect(text).toContain(number);
    await staffPage.goto(`/app/orders/${orderId}`);
    await expect(
        staffPage.getByRole('row', {
            name: /Bevestiging zonder e-mailadres/,
        }),
    ).toHaveCount(1);
});
