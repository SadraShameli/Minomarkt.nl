import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { expect, test } from '../fixtures/shop.ts';
import { ONE_PROJECT } from '../menu/shop-data.ts';

const Orders = z.object({ orders: z.array(z.object({ id: z.string() })) });

const Order = z.object({
    contact: z.object({ email: z.string().nullable(), phone: z.string() }),
    id: z.string(),
    state: z.enum(OrderState),
});

type Order = z.infer<typeof Order>;

async function findOrder(
    page: Page,
    isWanted: (order: Order) => boolean,
): Promise<Order> {
    const list = await page.request.get('/admin/orders?fields=id&limit=100');
    for (const { id } of Orders.parse(await list.json()).orders) {
        const answer = await page.request.get(`/admin/shop/orders/${id}`);
        const order = Order.parse(await answer.json());
        if (isWanted(order)) {
            return order;
        }
    }
    throw new Error('The invented data has no such order.');
}

async function openMessages(page: Page, { id }: Order) {
    await page.goto(`/app/orders/${id}`);
    await expect(
        page.getByRole('heading', { exact: true, name: 'Berichten' }),
    ).toBeVisible();
}

test('staff send the order details again, once per press', async ({
    messages,
    staffPage,
}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'Every browser finds the same order, and its mails are counted.',
    );
    const order = await findOrder(
        staffPage,
        ({ contact, state }) =>
            state === OrderState.Received && contact.email !== null,
    );
    const wanted = {
        channel: MessageChannel.Email,
        kind: MessageKind.OrderDetails,
        receiver: order.contact.email ?? '',
    };
    const before = (await messages.find(wanted)).length;
    await openMessages(staffPage, order);
    await staffPage.getByRole('button', { name: 'Bericht sturen' }).click();
    const panel = staffPage.getByRole('dialog');
    await panel.getByRole('combobox').click();
    await staffPage
        .getByRole('option', { name: 'Bestelgegevens, betaald, per e-mail' })
        .click();
    await panel.getByRole('button', { name: 'Versturen' }).dblclick();
    await expect(panel).toBeHidden();
    await expect
        .poll(async () => (await messages.find(wanted)).length, {
            timeout: 90_000,
        })
        .toBe(before + 1);
    await expect(
        staffPage.getByRole('row', { name: /Bestelgegevens, betaald/ }).first(),
    ).toBeVisible();
});

test('a note reaches a customer without an address by SMS', async ({
    messages,
    staffPage,
}) => {
    const order = await findOrder(
        staffPage,
        ({ contact, state }) =>
            state === OrderState.Received && contact.email === null,
    );
    const note = `Je kunt ook achterom, nummer ${Date.now()}.`;
    await openMessages(staffPage, order);
    await staffPage.getByRole('button', { name: 'Notitie sturen' }).click();
    const panel = staffPage.getByRole('dialog');
    const field = panel.getByLabel('Notitie voor de klant');
    await field.fill('Een lange tekst. '.repeat(40));
    await expect(panel.getByText(/te lang voor een sms/)).toBeVisible();
    await field.fill(note);
    await expect(panel.getByText(/te lang voor een sms/)).toBeHidden();
    await panel.getByRole('button', { name: 'Versturen' }).click();
    await expect(panel).toBeHidden();
    await expect
        .poll(
            async () => {
                const sent = await messages.find({
                    channel: MessageChannel.Sms,
                    kind: MessageKind.OrderNoteSms,
                    receiver: order.contact.phone,
                });
                return sent.some(({ text }) => text.includes(note));
            },
            { timeout: 90_000 },
        )
        .toBe(true);
});
