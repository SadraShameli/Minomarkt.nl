import { readFile } from 'node:fs/promises';

import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { makePerson } from '../access/own-staff.ts';
import { runJob } from '../access/run-job.ts';
import { type AccountPage, said } from './account-page.ts';
import { addEarlierOrders, expect, test } from './customer-orders.ts';
import { countAccounts } from './customer-rows.ts';

const DETAILS = '/account/bewerken/';
const ERASE = 'Account verwijderen';
const WAITS = 'Er loopt nog een bestelling.';
const FILE_LINK = /https?:\/\/[^\s"'<>]+\/mijn-gegevens\/\?[^\s"'<>]+/;
const WORK_TIME = 120_000;

const StoredOrder = z.object({
    amounts: z.object({ total: z.object({ netCents: z.number() }) }),
    contact: z.object({ email: z.string().nullable() }),
});

async function readOrder(staff: Page, orderId: string) {
    const answer = await staff.request.get(`/admin/shop/orders/${orderId}`);
    return StoredOrder.parse(await answer.json());
}

async function askErasing(account: AccountPage): Promise<void> {
    const { page } = account;
    await account.open(DETAILS);
    await account.button(ERASE).click();
    const question = page.getByRole('alertdialog', {
        name: 'Account verwijderen?',
    });
    await expect(question).toContainText('bewaren we 7 jaar');
    await question.getByRole('button', { name: ERASE }).click();
    await expect(question).toHaveCount(0);
    await expect(
        page.getByText(
            said(
                'We verwijderen je account pas als je op de link in de e-mail klikt.',
            ),
        ),
    ).toBeVisible();
}

async function confirmErasing(
    account: AccountPage,
    email: string,
): Promise<void> {
    await account.open(
        await account.linkInMail(MessageKind.PrivacyConfirmErase, email),
    );
    await account.button(ERASE).click();
    await expect(
        account.page.getByText('Je aanvraag is bevestigd.'),
    ).toBeVisible();
}

function expectErased(email: string): Promise<void> {
    return expect
        .poll(() => countAccounts(email), { timeout: WORK_TIME })
        .toBe(0);
}

test('8.1 a copy comes by mail after a confirmation', async ({
    account,
    messages,
    page,
}) => {
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    await account.open(DETAILS);
    await account.button('Vraag een kopie van je gegevens aan').click();
    await expect(
        page.getByText(
            said('Klik op de link in de e-mail om je kopie aan te vragen.'),
        ),
    ).toBeVisible();
    await account.open(
        await account.linkInMail(MessageKind.PrivacyConfirmCopy, email),
    );
    await account.button('Kopie aanvragen').click();
    await expect(
        page.getByText('We mailen je zodra je kopie klaar is.'),
    ).toBeVisible();

    const { html, text } = await messages.waitFor({
        channel: MessageChannel.Email,
        kind: MessageKind.PrivacyCopyReady,
        receiver: email,
    });
    const [address] = FILE_LINK.exec(html ?? text) ?? [];
    if (address === undefined) {
        throw new Error('The mail has no link to the copy.');
    }
    await page.goto(address);
    await expect(page.getByRole('main')).toContainText('Dat kan 7 dagen lang');
    const [file] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: 'Gegevens downloaden' }).click(),
    ]);
    expect(await readFile(await file.path(), 'utf8')).toContain(email);
    const [forMachines] = await Promise.all([
        page.waitForEvent('download'),
        page
            .getByRole('button', { name: 'Als gegevensbestand (JSON)' })
            .click(),
    ]);
    expect(forMachines.suggestedFilename()).toBe('mijn-gegevens.json');
    const written = await readFile(await forMachines.path(), 'utf8');
    expect(JSON.stringify(JSON.parse(written))).toContain(email);
    await expect(
        page.getByText('Gelukt. Het bestand staat bij je downloads.'),
    ).toBeVisible();
});

test('8.2 the account goes, and its order keeps the amounts', async ({
    account,
    orders,
    page,
    staffPage,
}) => {
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    const order = await orders.place(email);
    await orders.pickUp(order);
    await addEarlierOrders(page);
    const before = await readOrder(staffPage, order.orderId);

    await askErasing(account);
    await expect(page.getByText(WAITS)).toHaveCount(0);
    expect(await countAccounts(email)).toBe(1);
    await confirmErasing(account, email);
    await expectErased(email);
    await account.expectSignedOut();
    const after = await readOrder(staffPage, order.orderId);
    expect(after.contact.email).not.toBe(email);
    expect(after.amounts).toEqual(before.amounts);
});

test('8.2 with an open order the account waits, and says so', async ({
    account,
    orders,
    page,
    request,
}) => {
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    const order = await orders.place(email);
    await addEarlierOrders(page);
    await askErasing(account);
    await expect(page.getByText(said(WAITS))).toBeVisible();
    await confirmErasing(account, email);
    await expect(page.getByText(WAITS)).toBeVisible();
    expect(await countAccounts(email)).toBe(1);
    await account.open();
    await account.expectSignedIn();

    await orders.pickUp(order);
    await runJob('privacy-requests', await makePerson(request, Role.Owner));
    await expectErased(email);
});
