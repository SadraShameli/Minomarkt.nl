import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { WayToPay } from '@minomarkt/shared/values/order';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { inventEmail } from '../account/account-page.ts';
import { handOver } from '../customers/invented.ts';
import type { KeptMessages } from '../fixtures/messages.ts';
import { expect, test } from '../fixtures/shop.ts';

const NOTE = 'Klant heeft zich afgemeld voor beoordelingsverzoeken.';
const KEY_IN_LINK = /[?&]code=([^&\s)\]"]+)/;

const Order = z.object({
    id: z.string(),
    notes: z.array(z.object({ text: z.string() })),
});

type Order = z.infer<typeof Order>;

async function readOrder(page: Page, id: string): Promise<Order> {
    const answer = await page.request.get(`/admin/shop/orders/${id}`);
    return Order.parse(await answer.json());
}

async function readKey(
    page: Page,
    messages: KeptMessages,
    { id }: Order,
    receiver: string,
): Promise<string> {
    await page.goto(`/app/orders/${id}`);
    await page.getByRole('button', { name: 'Bericht sturen' }).click();
    const panel = page.getByRole('dialog');
    await panel.getByRole('combobox').click();
    await page
        .getByRole('option', { name: 'Bestelgegevens, per e-mail' })
        .click();
    await panel.getByRole('button', { name: 'Versturen' }).click();
    const { text } = await messages.waitFor({
        channel: MessageChannel.Email,
        kind: MessageKind.OrderDetails,
        receiver,
    });
    const key = KEY_IN_LINK.exec(text)?.[1];
    if (key === undefined) {
        throw new Error('The mail has no link with a key.');
    }
    return key;
}

test('one button stops the requests, opening the link does not', async ({
    messages,
    page,
    staffPage,
    store,
}) => {
    const receiver = inventEmail();
    const { orderId } = await store.order(WayToPay.Cash, {
        details: { email: receiver },
    });
    await handOver(staffPage, orderId);
    const order = await readOrder(staffPage, orderId);
    const key = await readKey(staffPage, messages, order, receiver);
    const atOnce = await page.request.get(`/api/afmelden?code=${key}`);
    expect(atOnce.url()).toContain('/afmelden/?');
    await page.goto(`/afmelden/?code=${key}`);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        'content',
        /noindex/,
    );
    expect((await readOrder(staffPage, order.id)).notes).toEqual(order.notes);
    await page.getByRole('button', { exact: true, name: 'Afmelden' }).click();
    await expect(
        page.getByRole('heading', { level: 1, name: 'Je bent afgemeld' }),
    ).toBeVisible();
    const { notes } = await readOrder(staffPage, order.id);
    expect(notes.filter(({ text }) => text === NOTE)).toHaveLength(1);
});

test('a stop link on the home address opens the same page', async ({
    page,
}) => {
    await page.goto('/?mino_review_optout=1&code=verzonnen');
    await page.getByRole('button', { exact: true, name: 'Afmelden' }).click();
    await expect(
        page.getByRole('heading', { level: 1, name: 'Afmelden niet gelukt' }),
    ).toBeVisible();
});

test('a mail program is told that a link is unknown', async ({ request }) => {
    const answer = await request.post('/api/afmelden?code=verzonnen');
    expect(answer.status()).toBe(404);
});
