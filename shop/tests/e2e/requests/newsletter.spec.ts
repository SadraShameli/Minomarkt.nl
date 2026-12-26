import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { FlowTag } from '../../flows.ts';
import { expect, test } from '../fixtures/shop.ts';
import { inventEmail, signUp } from './requests.ts';

const ALMOST_DONE = /Bijna klaar! Klik op de link/;

function invitationFor(receiver: string) {
    return {
        channel: MessageChannel.Email,
        kind: MessageKind.NewsletterConfirm,
        receiver,
    };
}

test(
    '5.1 and 5.3 a signup counts after the click, also the second time',
    { tag: FlowTag.Forms },
    async ({ messages, page }) => {
        const email = inventEmail();
        await page.goto('/contact/');
        await signUp(page, email);
        await expect(page.getByText(ALMOST_DONE)).toBeVisible();
        const { buttons } = await messages.waitFor(invitationFor(email));
        const link = buttons[0]?.address ?? '';
        for (let click = 0; click < 2; click += 1) {
            await page.goto(link);
            await expect(
                page.getByRole('heading', {
                    level: 1,
                    name: 'Je bent aangemeld',
                }),
            ).toBeVisible();
        }
        await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
            'content',
            /noindex/,
        );
    },
);

test('5.2 somebody on the list reads the same and gets no mail', async ({
    messages,
    page,
}) => {
    const email = inventEmail('subscribed');
    await page.goto('/contact/');
    await signUp(page, email);
    await expect(page.getByText(ALMOST_DONE)).toBeVisible();
    expect(await messages.find(invitationFor(email))).toEqual([]);
});

test('5.4 a wrong link leads to the form', async ({ page }) => {
    await page.goto('/?mino_nieuwsbrief=verzonnen');
    await expect(
        page.getByRole('heading', { level: 1, name: 'Aanmelden niet gelukt' }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Opnieuw aanmelden' }).click();
    await expect(
        page.getByRole('contentinfo').getByLabel('E-mailadres'),
    ).toBeInViewport();
});

test('5.5 a silent Brevo says that the mail comes later', async ({ page }) => {
    await page.goto('/contact/');
    await signUp(page, inventEmail('silent'));
    await expect(
        page.getByText(/De e-mail met de link om hem te bevestigen komt later/),
    ).toBeVisible();
});

test('a wrong address is named under the field', async ({ page }) => {
    await page.goto('/contact/');
    await signUp(page, 'gast');
    await expect(
        page.getByText('Vul een geldig e-mailadres in.'),
    ).toBeVisible();
});
