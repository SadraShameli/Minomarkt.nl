import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import type { Page } from '@playwright/test';

import { expectAccessible } from '../fixtures/accessibility.ts';
import { loadLateFields, openReady } from '../fixtures/ready.ts';
import { expect, test } from '../fixtures/shop.ts';
import {
    inNewsletterTurn,
    inventEmail,
    openList,
    signUp,
    withFullDay,
} from './requests.ts';

const ALMOST_DONE = /Bijna klaar! Klik op de link/;

function invitationFor(receiver: string) {
    return {
        channel: MessageChannel.Email,
        kind: MessageKind.NewsletterConfirm,
        receiver,
    };
}

async function signUpAlive(page: Page, email: string): Promise<void> {
    await loadLateFields(page);
    await signUp(page, email);
}

test('5.1 and 5.3 a signup counts after the click, also the second time', async ({
    messages,
    page,
}) => {
    test.slow();
    const email = inventEmail();
    await page.goto('/contact/');
    await inNewsletterTurn(async () => {
        await signUpAlive(page, email);
        await expect(page.getByText(ALMOST_DONE)).toBeVisible();
    });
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
    await expectAccessible(page);
});

test('3.4 an address that signs up again stays one request', async ({
    messages,
    newVisitor,
    ownerPage,
    page,
}) => {
    test.slow();
    const email = inventEmail();
    await inNewsletterTurn(async () => {
        for (const visitor of [page, await newVisitor()]) {
            await openReady(visitor, '/contact/');
            await signUpAlive(visitor, email);
            await expect(visitor.getByText(ALMOST_DONE)).toBeVisible();
        }
    });
    await expect
        .poll(async () => (await messages.find(invitationFor(email))).length)
        .toBe(2);
    await openList(ownerPage, { form: 'newsletter', q: email });
    await expect(ownerPage.getByText(email)).toHaveCount(1);
});

test('5.2 somebody on the list reads the same and gets no mail', async ({
    messages,
    page,
}) => {
    test.slow();
    const email = inventEmail('subscribed');
    await page.goto('/contact/');
    await inNewsletterTurn(async () => {
        await signUpAlive(page, email);
        await expect(page.getByText(ALMOST_DONE)).toBeVisible();
    });
    expect(await messages.find(invitationFor(email))).toEqual([]);
});

test('5.4 a wrong link leads to the form', async ({ page }) => {
    await page.goto('/nieuwsbrief/bevestigd/?code=verzonnen');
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
    await signUpAlive(page, inventEmail('silent'));
    await expect(
        page.getByText(/De e-mail met de link om hem te bevestigen komt later/),
    ).toBeVisible();
});

test('5.6 on a full day the mail comes later', async ({
    messages,
    newVisitor,
    page,
}) => {
    test.slow();
    const late = inventEmail();
    await inNewsletterTurn(async () => {
        await page.goto('/contact/');
        await signUpAlive(page, inventEmail());
        await expect(page.getByText(ALMOST_DONE)).toBeVisible();
        await withFullDay(async () => {
            const visitor = await newVisitor();
            await openReady(visitor, '/contact/');
            await signUpAlive(visitor, late);
            await expect(
                visitor.getByText(/Op een drukke dag is dat morgen\./),
            ).toBeVisible();
        });
    });
    expect(await messages.find(invitationFor(late))).toEqual([]);
});

test('a wrong address is named under the field', async ({ page }) => {
    await page.goto('/contact/');
    await signUpAlive(page, 'gast');
    await expect(
        page.getByText('Vul een geldig e-mailadres in.'),
    ).toBeVisible();
});

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('1.8 the newsletter form is there and names a mistake', async ({
        page,
    }) => {
        await page.goto('/contact/');
        await signUp(page, 'gast');
        const email = page.getByRole('contentinfo').getByLabel('E-mailadres');
        await expect(email).toHaveValue('gast');
        await expect(
            page.getByText('Vul een geldig e-mailadres in.'),
        ).toBeVisible();
    });
});
