import { randomInt } from 'node:crypto';

import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { expectAccessible } from '../fixtures/accessibility.ts';
import { keepInside } from '../fixtures/borders.ts';
import { forgetSharedLimits } from '../fixtures/limits.ts';
import { openReady } from '../fixtures/ready.ts';
import { expect, test } from '../fixtures/shop.ts';
import {
    fillContact,
    fillTrap,
    formWith,
    inDays,
    inventEmail,
    inventName,
    openList,
    sendContact,
    startedEarlier,
} from './requests.ts';

const SEND_CATERING = 'Aanvraag versturen';

const Catering = z.object({
    amounts: z
        .object({
            portions: z
                .array(z.object({ advice: z.string(), name: z.string() }))
                .nullish(),
        })
        .nullish(),
});

test('1.1 the catering form asks no email address', async ({ page }) => {
    await page.goto('/catering/');
    const form = formWith(page, SEND_CATERING);
    for (const label of [
        'Naam',
        'Telefoon',
        'Datum',
        'Aantal personen',
        'Wensen',
    ]) {
        await expect(form.getByLabel(label)).toBeVisible();
    }
    await expect(form.getByLabel('E-mailadres')).toHaveCount(0);
});

test('1.2 and 1.3 the contact form names each mistake and keeps the rest', async ({
    page,
}) => {
    await fillContact(page, { email: 'gast', message: 'Blijft staan' });
    const form = formWith(page, 'Versturen');
    await form.getByRole('button', { name: 'Versturen' }).click();
    await expect(form.getByText('Naam is een verplicht veld.')).toBeVisible();
    await expect(
        form.getByText('Vul een geldig e-mailadres in.'),
    ).toBeVisible();
    await expect(form.getByLabel('Naam')).toBeFocused();
    await expect(form.getByLabel('Bericht')).toHaveValue('Blijft staan');
    await expectAccessible(page);
});

test('1.4 a date of today is refused, tomorrow can be chosen by keyboard', async ({
    page,
}) => {
    await page.goto('/catering/');
    const form = formWith(page, SEND_CATERING);
    const date = form.getByLabel('Datum');
    await date.fill(inDays(0));
    await page.keyboard.press('Escape');
    await form.getByRole('button', { name: SEND_CATERING }).click();
    await expect(form.getByText('Kies een datum vanaf morgen.')).toBeVisible();
    await date.fill('');
    await date.press('ArrowDown');
    await expect(
        page.getByRole('dialog', { name: 'Datum' }).locator('td button:focus'),
    ).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(date).toHaveValue(inDays(1));
    await expect(date).toBeFocused();
});

test('1.5 a catering request reaches staff', async ({ page, staffPage }) => {
    const name = inventName();
    await page.goto('/catering/');
    const form = formWith(page, SEND_CATERING);
    await form.getByLabel('Naam').fill(name);
    await form.getByLabel('Telefoon').fill('020 000 0042');
    await form.getByLabel('Datum').fill(inDays(14));
    await page.keyboard.press('Escape');
    await form.getByLabel('Aantal personen').fill('25');
    await form.getByRole('button', { name: SEND_CATERING }).click();
    await expect(
        page.getByText('We bellen je zo snel mogelijk.'),
    ).toBeVisible();
    await expectAccessible(page);
    await openList(staffPage, { q: name });
    await expect(staffPage.getByText(name)).toBeVisible();
});

test('1.6 a contact message gives the sender a receipt', async ({
    messages,
    page,
}) => {
    const email = inventEmail();
    await forgetSharedLimits();
    await sendContact(page, { email, name: inventName() });
    await expect(
        page.getByRole('status').filter({ hasText: 'Bedankt!' }),
    ).toBeFocused();
    await expectAccessible(page);
    const receipt = await messages.waitFor({
        channel: MessageChannel.Email,
        kind: MessageKind.FormReceipt,
        receiver: email,
    });
    expect(receipt.subject).toContain('We hebben je bericht ontvangen');
});

test('1.7 nothing typed is lost when the shop is silent', async ({ page }) => {
    const name = inventName();
    await fillContact(page, { name });
    await page.route('**/contact/', (route) =>
        route.request().method() === 'POST' ? route.abort() : route.fallback(),
    );
    const form = formWith(page, 'Versturen');
    await form.getByRole('button', { name: 'Versturen' }).click();
    await expect(
        page.getByText(
            'Versturen is niet gelukt. Probeer het opnieuw of bel ons.',
        ),
    ).toBeVisible({ timeout: 20_000 });
    await expect(form.getByLabel('Naam')).toHaveValue(name);
});

test('typed text is not lost by a link or Back', async ({ page }) => {
    await openReady(page, '/');
    await page
        .locator('a[href="/catering/"]')
        .filter({ visible: true })
        .first()
        .press('Enter');
    await page.waitForURL('**/catering/');
    const wishes = formWith(page, SEND_CATERING).getByLabel('Wensen');
    await wishes.fill('Blijft staan');
    const question = page.getByRole('alertdialog', {
        name: 'Weet je zeker dat je weg wilt?',
    });
    const homeLink = page.getByRole('banner').getByRole('link').first();
    const goBack = () => page.evaluate(() => window.history.back());
    for (const leave of [() => homeLink.click(), goBack]) {
        await leave();
        await expect(question).toBeVisible();
        await expectAccessible(page);
        await question.getByRole('button', { name: 'Blijven' }).click();
        await expect(question).toBeHidden();
        await expect(page).toHaveURL(/\/catering\/$/);
        await expect(wishes).toHaveValue('Blijft staan');
    }
    await homeLink.click();
    await question.getByRole('button', { name: 'Toch weggaan' }).click();
    await expect(page).toHaveURL((address) => address.pathname === '/');
    await expect(question).toBeHidden();
    await page
        .getByRole('contentinfo')
        .locator('a[href="/contact/"]')
        .filter({ visible: true })
        .first()
        .click();
    await expect(page).toHaveURL(/\/contact\/$/);
    await expect(question).toBeHidden();
});

test('1.9 the start box fills the form', async ({ isMobile, page }) => {
    test.skip(isMobile, 'The start box has no fields on a phone');
    await page.goto('/catering/');
    const start = page
        .getByRole('main')
        .locator('form')
        .filter({ hasNot: page.getByLabel('Telefoon') })
        .filter({ has: page.getByLabel('Datum') });
    await start.getByLabel('Datum').fill(inDays(10));
    await page.keyboard.press('Escape');
    await start.getByLabel('Aantal personen').fill('30');
    await start.getByRole('button').last().click();
    const form = formWith(page, SEND_CATERING);
    await expect(form.getByLabel('Datum')).toHaveValue(inDays(10));
    await expect(form.getByLabel('Aantal personen')).toHaveValue('30');
});

test('2.1 a filled trap gives the normal thanks, and lands in spam', async ({
    ownerPage,
    page,
}) => {
    const name = inventName();
    await fillContact(page, { name });
    await fillTrap(page);
    await formWith(page, 'Versturen')
        .getByRole('button', { name: 'Versturen' })
        .click();
    await expect(page.getByText('Bedankt!')).toBeVisible();
    await openList(ownerPage, { view: 'spam', q: name });
    await expect(ownerPage.getByText(name)).toBeVisible();
});

test('2.2 and 3.2 a request without a proof is checked, until a valid one comes', async ({
    newVisitor,
    ownerPage,
    page,
}) => {
    const content = { email: inventEmail(), name: inventName() };
    await page.route('**/api/requests/challenge', (route) => route.abort());
    await sendContact(page, content);
    await openList(ownerPage, { view: 'doubtful', q: content.name });
    await expect(ownerPage.getByText(content.name)).toBeVisible();
    await sendContact(await newVisitor(), content);
    await openList(ownerPage, { q: content.name });
    await expect(ownerPage.getByText(content.name)).toHaveCount(1);
});

test('3.3 a valid request after spam is a new one', async ({
    newVisitor,
    ownerPage,
    page,
}) => {
    const content = { email: inventEmail(), name: inventName() };
    await fillContact(page, content);
    await fillTrap(page);
    await formWith(page, 'Versturen')
        .getByRole('button', { name: 'Versturen' })
        .click();
    await expect(page.getByText('Bedankt!')).toBeVisible();
    await sendContact(await newVisitor(), content);
    for (const view of ['spam', 'inbox']) {
        await openList(ownerPage, { view, q: content.name });
        await expect(ownerPage.getByText(content.name)).toHaveCount(1);
    }
});

test('3.1 the same message twice stays one request', async ({
    newVisitor,
    page,
    staffPage,
}) => {
    const content = { email: inventEmail(), name: inventName() };
    await sendContact(page, content);
    await sendContact(await newVisitor(), content);
    await openList(staffPage, { q: content.name });
    await expect(staffPage.getByText(content.name)).toHaveCount(1);
});

test('6.1 a link leads to the form with its title', async ({ page }) => {
    await page.goto('/contact/');
    const section = page
        .getByRole('main')
        .locator('[id]')
        .filter({ has: page.getByRole('button', { name: 'Versturen' }) })
        .last();
    const anchor = await section.getAttribute('id');
    await page.goto(`/contact/#${anchor}`);
    await expect(formWith(page, 'Versturen')).toBeInViewport();
});

test('6.2 the advice about amounts stands above the form', async ({
    page,
    pages,
}) => {
    const { address, blocks } = await pages.withBlock('catering');
    const { amounts } = Catering.parse(
        blocks.find(({ blockType }) => blockType === 'catering'),
    );
    test.skip(!amounts?.portions?.length, 'The page gives no advice.');
    await page.goto(address);
    const main = page.getByRole('main');
    for (const { advice, name } of amounts?.portions ?? []) {
        await expect(main.getByText(name).first()).toBeVisible();
        await expect(main.getByText(advice).first()).toBeVisible();
    }
});

function openPlain(page: Page, address: string): Promise<unknown> {
    return page.goto(address);
}

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('1.8 a mistake comes back with what was typed', async ({ page }) => {
        await fillContact(
            page,
            { email: 'gast', message: 'Blijft staan' },
            openPlain,
        );
        await formWith(page, 'Versturen')
            .getByRole('button', { name: 'Versturen' })
            .click();
        const form = formWith(page, 'Versturen');
        await expect(
            form.getByText('Naam is een verplicht veld.'),
        ).toBeVisible();
        await expect(form.getByLabel('Bericht')).toHaveValue('Blijft staan');
    });
});

test('2.4 without scripts a plain text goes to the inbox, one with a link is checked', async ({
    browser,
    ownerPage,
}) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const visitor = `10.22.${randomInt(1, 255)}.${randomInt(1, 255)}`;
    const refused = await keepInside(context, visitor);
    const page = await context.newPage();
    const plain = inventName();
    const linked = inventName();
    for (const [name, message] of [
        [plain, 'Zijn jullie open?'],
        [linked, 'Kijk op www.example.test'],
    ] as const) {
        await fillContact(page, { message, name }, openPlain);
        await startedEarlier(visitor);
        await formWith(page, 'Versturen')
            .getByRole('button', { name: 'Versturen' })
            .click();
        await expect(page.getByText('Bedankt!')).toBeInViewport();
    }
    await context.close();
    expect(refused).toEqual([]);
    await openList(ownerPage, { q: plain });
    await expect(ownerPage.getByText(plain)).toBeVisible();
    await openList(ownerPage, { view: 'doubtful', q: linked });
    await expect(ownerPage.getByText(linked)).toBeVisible();
});

test('2.3 a proof counts once', async ({ newVisitor, ownerPage, page }) => {
    const challenge = '**/api/requests/challenge';
    const first = { email: inventEmail(), name: inventName() };
    const second = { email: inventEmail(), name: inventName() };
    const given = page.waitForResponse(challenge);
    await sendContact(page, first);
    const body = await (await given).text();
    const visitor = await newVisitor();
    await visitor.route(challenge, (route) =>
        route.fulfill({ body, contentType: 'application/json' }),
    );
    await sendContact(visitor, second);
    await openList(ownerPage, { q: first.name });
    await expect(ownerPage.getByText(first.name)).toBeVisible();
    await openList(ownerPage, { view: 'doubtful', q: second.name });
    await expect(ownerPage.getByText(second.name)).toBeVisible();
});

test('2.5 the sixth form in 15 minutes is refused', async ({ page }) => {
    test.setTimeout(120_000);
    const email = inventEmail();
    const content = { email, name: inventName() };
    for (let turn = 0; turn < 5; turn += 1) {
        await sendContact(page, content);
    }
    await fillContact(page, content);
    const form = formWith(page, 'Versturen');
    await form.getByRole('button', { name: 'Versturen' }).click();
    await expect(
        page.getByText('Te veel aanvragen. Probeer het later opnieuw.'),
    ).toBeVisible();
    await expect(form.getByLabel('Naam')).toHaveValue(content.name);
});
