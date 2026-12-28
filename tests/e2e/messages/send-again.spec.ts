import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { WayToPay } from '@minomarkt/shared/values/order';
import type { Page } from '@playwright/test';

import { inventEmail } from '../account/account-page.ts';
import { expect, test } from '../fixtures/shop.ts';

async function openMessages(page: Page, orderId: string): Promise<void> {
    await page.goto(`/app/orders/${orderId}`);
    await expect(
        page.getByRole('heading', { exact: true, name: 'Berichten' }),
    ).toBeVisible();
}

test('staff send the order details again, once per press', async ({
    messages,
    staffPage,
    store,
}) => {
    const receiver = inventEmail();
    const { orderId } = await store.order(WayToPay.Cash, {
        details: { email: receiver },
    });
    const wanted = {
        channel: MessageChannel.Email,
        kind: MessageKind.OrderDetails,
        receiver,
    };
    const before = (await messages.find(wanted)).length;
    await openMessages(staffPage, orderId);
    await staffPage.getByRole('button', { name: 'Bericht sturen' }).click();
    const panel = staffPage.getByRole('dialog');
    await panel.getByRole('combobox').click();
    await staffPage
        .getByRole('option', { name: 'Bestelgegevens, per e-mail' })
        .click();
    await panel.getByRole('button', { name: 'Versturen' }).dblclick();
    await expect(panel).toBeHidden();
    await expect
        .poll(async () => (await messages.find(wanted)).length, {
            timeout: 90_000,
        })
        .toBe(before + 1);
    await expect(
        staffPage.getByRole('row', { name: /Bestelgegevens/ }).first(),
    ).toBeVisible();
});

test('a note to a customer who cannot be reached asks to call', async ({
    staffPage,
    store,
}) => {
    const { orderId } = await store.order();
    await openMessages(staffPage, orderId);
    await staffPage.getByRole('button', { name: 'Notitie sturen' }).click();
    const panel = staffPage.getByRole('dialog');
    await expect(panel.getByText(/Bel de klant\.$/)).toBeVisible();
    await expect(panel.getByRole('textbox')).toHaveCount(0);
});
