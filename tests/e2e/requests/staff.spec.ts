import type { Page } from '@playwright/test';

import { expectAccessible } from '../fixtures/accessibility.ts';
import { forgetSharedLimits } from '../fixtures/limits.ts';
import { expect, test } from '../fixtures/shop.ts';
import { inventName, openList, sendContact } from './requests.ts';

async function openRequest(page: Page, name: string): Promise<void> {
    await openList(page, { q: name });
    await page.getByText(name).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

async function press(page: Page, action: string): Promise<void> {
    await forgetSharedLimits();
    await page.getByRole('button', { exact: true, name: action }).click();
    await page
        .getByRole('alertdialog')
        .getByRole('button', { name: action })
        .click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
}

test('4.1 the page shows six views with a number', async ({
    page,
    staffPage,
}) => {
    const name = inventName();
    await sendContact(page, { name });
    await openList(staffPage, {});
    for (const view of [
        'Inbox',
        'Ongelezen',
        'Afgehandeld',
        'Te controleren',
        'Spam',
        'Prullenbak',
    ]) {
        await expect(
            staffPage.getByRole('tab', {
                name: new RegExp(String.raw`^${view} \(\d+\)$`),
            }),
        ).toBeVisible();
    }
    const request = staffPage.getByRole('link', { name });
    await expect(request).toBeVisible();
    await expectAccessible(staffPage, { within: 'main' });
    await request.press('Enter');
    await expect(staffPage).toHaveURL(/\/aanvragen\/formreq_/);
});

test('4.2 and 4.6 opening counts as reading, and staff see no buttons', async ({
    page,
    staffPage,
}) => {
    const name = inventName();
    await sendContact(page, { name });
    await openRequest(staffPage, name);
    await expect(staffPage.getByText(/^Gelezen door/)).toBeVisible();
    await expect(
        staffPage.getByRole('button', { name: 'Naar prullenbak' }),
    ).toHaveCount(0);
});

test('4.3 the owner assigns, closes and opens again', async ({
    ownerPage,
    page,
}) => {
    const name = inventName();
    await sendContact(page, { name });
    await openRequest(ownerPage, name);
    await ownerPage.getByRole('combobox', { name: 'Toewijzen aan' }).click();
    await ownerPage.getByRole('option').first().click();
    await ownerPage
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Toewijzen' })
        .click();
    await expect(ownerPage.getByText(/^Toegewezen door/)).toBeVisible();
    await press(ownerPage, 'Markeer als afgehandeld');
    await expect(ownerPage.getByText(/^Afgehandeld door/)).toBeVisible();
    await press(ownerPage, 'Heropenen');
    await expect(ownerPage.getByText(/^Heropend door/)).toBeVisible();
});

test('4.4 and 4.5 a request comes back from the bin, or goes for good', async ({
    ownerPage,
    page,
}) => {
    const name = inventName();
    await sendContact(page, { name });
    await openRequest(ownerPage, name);
    await press(ownerPage, 'Naar prullenbak');
    await press(ownerPage, 'Terug naar inbox');
    await press(ownerPage, 'Naar prullenbak');
    await press(ownerPage, 'Definitief verwijderen');
    await openList(ownerPage, { view: 'trash', q: name });
    await expect(
        ownerPage.getByText('Er zijn geen aanvragen in dit overzicht.'),
    ).toBeVisible();
});

test('4.7 the second person reads that it was changed', async ({
    ownerPage,
    page,
}) => {
    const name = inventName();
    await sendContact(page, { name });
    await openRequest(ownerPage, name);
    const other = await ownerPage.context().newPage();
    await openRequest(other, name);
    await ownerPage.route('**/admin/shop/requests/*', (route) =>
        route.request().method() === 'GET' ? route.abort() : route.fallback(),
    );
    await press(other, 'Markeer als afgehandeld');
    await press(ownerPage, 'Markeer als spam');
    await expect(
        ownerPage.getByText(/intussen door iemand anders aangepast/),
    ).toBeVisible();
    await ownerPage.unroute('**/admin/shop/requests/*');
    await expect(ownerPage.getByText(/^Afgehandeld door/)).toBeVisible({
        timeout: 20_000,
    });
});

test('4.8 and 4.9 found requests change together', async ({
    newVisitor,
    ownerPage,
    page,
}) => {
    const name = inventName();
    await sendContact(page, { message: 'Eerste vraag', name });
    await sendContact(await newVisitor(), { message: 'Tweede vraag', name });
    await openList(ownerPage, { days: '7', form: 'contact', q: name });
    await expect(ownerPage.getByText(name)).toHaveCount(2);
    await ownerPage
        .getByRole('checkbox', { name: 'Kies alle aanvragen op deze pagina' })
        .click();
    await ownerPage.getByRole('button', { name: /Naar prullenbak/ }).click();
    await ownerPage
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Naar prullenbak' })
        .click();
    await expect(ownerPage.getByText('2 gewijzigd.')).toBeVisible();
});
