import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import type { Locator, Page } from '@playwright/test';

import { FlowTag } from '../../flows.ts';
import { OrderSteps } from '../menu/order-steps.ts';
import { dishPage } from '../menu/shop-data.ts';
import type { AccountPage } from './account-page.ts';
import {
    CALZONE,
    type CustomerOrders,
    dayInWords,
    expect,
    test,
} from './customer-orders.ts';
import { keepAllergensOfOldShop, readAllergens } from './customer-rows.ts';
import { heldByUnitTests } from './unit-tests.ts';

const PREFERENCES = '/account/voorkeuren/';
const PREFERRED = '18:00';
const SAVED = 'Voorkeuren opgeslagen.';
const QUESTION = 'Mogen we je allergenen bewaren?';
const AVOIDED = ['Gluten', 'Melk'] as const;
const WARNING = 'Je wilt dit vermijden';
const PAGES = [
    '/account/',
    '/account/adres/',
    '/account/bestellingen/',
    '/account/bewerken/',
    '/account/loyaliteit/',
    '/account/verlanglijst/',
    PREFERENCES,
] as const;

heldByUnitTests([
    {
        file: 'apps/medusa/tests/workflows/newsletter/switch-off.test.ts',
        scenario: '6.6 the shop',
        title: 'is off in the shop before Brevo is asked',
    },
    {
        file: 'apps/medusa/tests/workflows/newsletter/switch-off.test.ts',
        scenario: '6.6 no answer of Brevo',
        title: 'keeps the address while Brevo gives no answer',
    },
    {
        file: 'apps/medusa/tests/workflows/newsletter/switch-off.test.ts',
        scenario: '6.6 the alert',
        title: 'asks staff to do it at Brevo, once',
    },
]);

function question(page: Page): Locator {
    return page.getByRole('region', { name: QUESTION });
}

async function customerOfOldShop(
    account: AccountPage,
    orders: CustomerOrders,
): Promise<string> {
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    await keepAllergensOfOldShop(email, await orders.allergenIds(AVOIDED));
    return email;
}

async function expectWarning(page: Page, isWarned: boolean): Promise<void> {
    await page.goto(dishPage(CALZONE.key));
    await expect(
        page.getByRole('heading', { level: 1, name: CALZONE.name }),
    ).toBeVisible();
    const warning = page.getByText(WARNING).first();
    await (isWarned
        ? expect(warning).toBeVisible()
        : expect(warning).toBeHidden());
}

test('6.5 the checkout opens on the first day with the preferred time', async ({
    account,
    orders,
    page,
}) => {
    test.slow();
    await account.makeAccount(MessageKind.SignInLinkNew);
    await account.open(PREFERENCES);
    const time = page.getByLabel('Voorkeur afhaaltijd');
    await expect(time.locator('option').first()).toHaveText('Geen voorkeur');
    await time.selectOption(PREFERRED);
    await account.button('Voorkeuren opslaan').click();
    await expect(page.getByText(SAVED).first()).toBeVisible();
    await page.reload();
    await expect(time).toHaveValue(PREFERRED);

    const steps = new OrderSteps(page);
    await page.goto(dishPage(CALZONE.key));
    await steps.orderButton().click();
    await steps.cartHolds(1);
    const day = await orders.firstFreeDay(PREFERRED);
    await page.goto('/afrekenen/');
    await expect(
        page.getByRole('radio', { name: dayInWords(day) }),
    ).toBeChecked();
    await expect(page.getByLabel('Tijdstip')).toHaveValue(PREFERRED);
});

test('the choices of messages stay as they were set', async ({
    account,
    page,
}) => {
    await account.makeAccount(MessageKind.SignInLinkNew);
    await account.open(PREFERENCES);
    const reminder = page.getByRole('switch', { name: 'Afhaalherinnering' });
    const reviews = page.getByRole('switch', {
        name: 'Beoordelingsverzoeken',
    });
    await expect(reminder).toBeChecked();
    await reminder.click();
    await account.button('Voorkeuren opslaan').click();
    await expect(page.getByText(SAVED).first()).toBeVisible();
    await page.reload();
    await expect(reminder).not.toBeChecked();
    await expect(reviews).toBeChecked();
});

test(
    '6.7 every page asks about allergens of the old shop, which still warn',
    { tag: FlowTag.Account },
    async ({ account, orders, page }) => {
        test.slow();
        const email = await customerOfOldShop(account, orders);
        for (const address of PAGES) {
            await page.goto(address);
            await expect(question(page), address).toBeVisible();
            for (const name of AVOIDED) {
                await expect(question(page)).toContainText(name);
            }
        }
        await expectWarning(page, true);
        await page.goto(PREFERENCES);
        await expect(question(page)).toBeVisible();
        const kept = await readAllergens(email);
        expect(kept.allergens).toHaveLength(AVOIDED.length);
        expect(kept.allergens_consent_at).toBeNull();
    },
);

test(
    '6.8 "yes" keeps the allergens with time and text, and asks no more',
    { tag: FlowTag.Account },
    async ({ account, orders, page }) => {
        test.slow();
        const email = await customerOfOldShop(account, orders);
        await account.open();
        await question(page)
            .getByRole('button', { name: 'Ja, bewaar ze' })
            .click();
        await expect(
            page.getByText('Je allergenen blijven bewaard.').first(),
        ).toBeVisible();
        await expect(question(page)).toHaveCount(0);
        const kept = await readAllergens(email);
        expect(kept.allergens).toHaveLength(AVOIDED.length);
        expect(kept.allergens_consent_at).not.toBeNull();
        expect(kept.allergens_consent_text).toContain(QUESTION);
        await account.open(PREFERENCES);
        await account.expectSignedIn();
        await expect(question(page)).toHaveCount(0);
        await expectWarning(page, true);
    },
);

test(
    '6.8 "no" removes the allergens at once, and nothing warns',
    { tag: FlowTag.Account },
    async ({ account, orders, page }) => {
        test.slow();
        const email = await customerOfOldShop(account, orders);
        await account.open();
        await question(page)
            .getByRole('button', { name: 'Nee, verwijder ze' })
            .click();
        await expect(
            page
                .getByText(
                    'Je allergenen zijn verwijderd. We waarschuwen je niet meer.',
                )
                .first(),
        ).toBeVisible();
        await expect(question(page)).toHaveCount(0);
        expect((await readAllergens(email)).allergens ?? []).toEqual([]);
        await expectWarning(page, false);
        await account.open();
        await account.expectSignedIn();
        await expect(question(page)).toHaveCount(0);
    },
);
