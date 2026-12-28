import { readMode, ShopMode } from '@minomarkt/shared/mode';
import { Role } from '@minomarkt/shared/values/people';
import type { Page } from '@playwright/test';
import { generateSync } from 'otplib';
import { z } from 'zod';

import { readSetting } from '../fixtures/settings.ts';
import { expect, test } from '../fixtures/shop.ts';
import {
    dashboard,
    doConfirmed,
    fillPassword,
    inDatabase,
    makePerson,
    nextCode,
    readLog,
    savedStateAt,
    signInByCall,
} from './own-staff.ts';

const REFUSED = 'Toegang geweigerd';
const NO_SECOND_STEP =
    'The own computer asks no second step. SHOP_MODE=test does.';
const PROFILE = /\/app\/settings\/profile$/;
const ORDERS = /\/app\/orders$/;
const MENU = 'aside nav a';
const NO_MENU_ON_PHONE = 'A phone keeps the menu behind a button.';

test.describe.configure({ timeout: 180_000 });

const Factors = z.object({
    mfa_factors: z.array(z.object({ id: z.string() })),
});

async function setUpSecondStep(page: Page) {
    await page.getByRole('button', { name: 'Inschakelen' }).click();
    const window = page.getByRole('dialog');
    const secret = await window.locator('.font-mono .truncate').innerText();
    await window.locator('input').first().fill(generateSync({ secret }));
    const codes = window.locator('p.font-mono, span.font-mono');
    await expect(codes.first()).toBeVisible();
    const recoveryCodes = await codes.allInnerTexts();
    return { recoveryCodes, secret };
}

test('a new person sets up a second step and signs in with it', async ({
    newVisitor,
    request,
}) => {
    test.skip(readMode() === ShopMode.Local, NO_SECOND_STEP);
    const person = await makePerson(request, Role.Staff);
    const page = await newVisitor();
    await fillPassword(page, person);
    await expect(page).toHaveURL(PROFILE);
    await expect(
        page.getByText('Zet eerst tweestapsverificatie aan.'),
    ).toBeVisible();
    await page.goto(dashboard('/app/orders'));
    await expect(page).toHaveURL(PROFILE);
    const { recoveryCodes, secret } = await setUpSecondStep(page);
    expect(recoveryCodes.length).toBeGreaterThan(5);

    const withCode = await newVisitor();
    await fillPassword(withCode, person);
    const field = withCode.locator('input').first();
    await expect(withCode.getByText('Vul de code van 6 cijfers')).toBeVisible();
    await field.fill(nextCode(secret));
    await expect(withCode).toHaveURL(ORDERS);

    const withRecovery = await newVisitor();
    await fillPassword(withRecovery, person);
    await withRecovery
        .getByRole('button', { name: 'Gebruik een herstelcode' })
        .click();
    await withRecovery
        .getByPlaceholder('Herstelcode')
        .fill(recoveryCodes[0] ?? '');
    await withRecovery.getByRole('button', { name: 'Verifiëren' }).click();
    await expect(withRecovery).toHaveURL(ORDERS);
});

test('a second step that is on stays on', async ({ newVisitor, request }) => {
    const page = await newVisitor();
    await signInByCall(page, await makePerson(request, Role.Staff));
    const answer = await page.request.get(dashboard('/auth/mfa/factors'));
    const { mfa_factors: factors } = Factors.parse(await answer.json());
    for (const { id } of factors) {
        const refused = await page.request.delete(
            dashboard(`/auth/mfa/factors/${id}`),
            { data: {} },
        );
        expect(refused.status()).toBe(403);
    }
    expect((await page.request.get(dashboard('/admin/orders'))).ok()).toBe(
        true,
    );
});

test('somebody who is removed is out at the next click', async ({
    isMobile,
    newVisitor,
    request,
}) => {
    test.skip(isMobile, NO_MENU_ON_PHONE);
    const [owner, staff] = await Promise.all([newVisitor(), newVisitor()]);
    const person = await makePerson(request, Role.Staff);
    await signInByCall(owner, await makePerson(request, Role.Owner));
    await signInByCall(staff, person);
    await staff.goto(dashboard('/app/orders'));
    await expect(staff.locator(MENU).first()).toBeVisible();
    await doConfirmed(owner, `/admin/shop/staff/${person.id}`, {
        work: 'remove',
    });
    await staff.getByRole('link', { name: 'Voorraad' }).click();
    await expect(staff).toHaveURL(/\/app\/login/);
});

test('another role counts at the next click', async ({
    newVisitor,
    request,
}) => {
    const [owner, other] = await Promise.all([newVisitor(), newVisitor()]);
    const person = await makePerson(request, Role.Owner);
    await signInByCall(owner, await makePerson(request, Role.Owner));
    await signInByCall(other, person);
    const keys = dashboard('/admin/api-keys');
    expect((await other.request.get(keys)).ok()).toBe(true);
    const address = `/admin/shop/staff/${person.id}`;
    await doConfirmed(owner, address, {
        role: Role.Staff,
        seen: await savedStateAt(owner, address),
        work: 'save',
    });
    expect((await other.request.get(keys)).status()).toBe(401);
});

test('staff see no menu item of the owner, and no page by hand', async ({
    isMobile,
    newVisitor,
    request,
}) => {
    test.skip(isMobile, NO_MENU_ON_PHONE);
    const [owner, staff] = await Promise.all([newVisitor(), newVisitor()]);
    const person = await makePerson(request, Role.Staff);
    await signInByCall(owner, await makePerson(request, Role.Owner));
    await signInByCall(staff, person);
    for (const page of [owner, staff]) {
        await page.goto(dashboard('/app/products'));
        await expect(page.locator(MENU).first()).toBeVisible();
        for (const closed of [
            'a[href*="/products/export"]',
            'a[href*="/products/import"]',
            'button[aria-label="Indeling aanpassen"]',
        ]) {
            await expect(page.locator(closed)).toBeHidden();
        }
    }
    for (const name of ['Aanbiedingen', 'Inhoud']) {
        const item = { exact: true, name };
        await expect(owner.getByRole('link', item)).toBeVisible();
        await expect(staff.getByRole('link', item)).toHaveCount(0);
    }
    await staff.goto(dashboard('/app/price-lists'));
    await expect(staff.getByText(REFUSED)).toBeVisible();
    const refused = await staff.request.get(
        dashboard('/admin/shop/settings/points'),
    );
    expect(refused.status()).toBe(403);
    expect(await readLog(person)).toContainEqual({
        action: 'address.open',
        result: 'refused',
    });
});

test('a user of Medusa who is not staff reaches nothing', async ({
    newVisitor,
    request,
}) => {
    const person = await makePerson(request, Role.Owner);
    const page = await newVisitor();
    await signInByCall(page, person);
    await inDatabase(
        (sql) => sql`delete from "staff_member" where "id" = ${person.id}`,
    );
    for (const address of ['/admin/users/me', '/admin/orders']) {
        const answer = await page.request.get(dashboard(address));
        expect(answer.status()).toBe(401);
    }
});

test('the content admin opens for the owner, in this browser only', async ({
    newVisitor,
    request,
}) => {
    const content = new URL('/admin', readSetting('SITE_ADDRESS')).href;
    const page = await newVisitor();
    await signInByCall(page, await makePerson(request, Role.Owner));
    const returned = page.waitForRequest(/\/staff\/callback\?/);
    await page.goto(content);
    const link = (await returned).url();
    await expect(page).toHaveURL(new RegExp(`^${content}`));
    await expect(
        page.getByRole('link', { exact: true, name: 'Toon alle Media' }),
    ).toBeVisible();

    const other = await newVisitor();
    expect((await other.goto(link))?.status()).toBe(401);

    const colleague = await newVisitor();
    await signInByCall(colleague, await makePerson(request, Role.Staff));
    await colleague.goto(content);
    await expect(
        colleague.getByRole('heading', {
            name: 'Alleen de eigenaar kan de inhoud van de site',
        }),
    ).toBeVisible();
});
