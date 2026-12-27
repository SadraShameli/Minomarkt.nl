import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import type { Locator, Page } from '@playwright/test';

import { allergensOf } from '../fixtures/found-menu.ts';
import { OrderSteps } from '../menu/order-steps.ts';
import { dishPage } from '../menu/shop-data.ts';
import type { AccountPage } from './account-page.ts';
import { dayInWords, expect, test } from './customer-orders.ts';
import { keepAllergensOfOldShop, readAllergens } from './customer-rows.ts';

const PREFERENCES = '/account/voorkeuren/';
const SAVED = 'Voorkeuren opgeslagen.';
const QUESTION = 'Mogen we je allergenen bewaren?';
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

function question(page: Page): Locator {
    return page.getByRole('region', { name: QUESTION });
}

async function customerOfOldShop(
    account: AccountPage,
    dish: Dish,
): Promise<string> {
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    await keepAllergensOfOldShop(
        email,
        allergensOf(dish).map(({ id }) => id),
    );
    return email;
}

async function expectWarning(
    page: Page,
    dish: Dish,
    isWarned: boolean,
): Promise<void> {
    await page.goto(dishPage(dish));
    await expect(
        page.getByRole('heading', { level: 1, name: dish.name }),
    ).toBeVisible();
    const warning = page.getByText(WARNING).first();
    await (isWarned
        ? expect(warning).toBeVisible()
        : expect(warning).toBeHidden());
}

test('6.5 the checkout opens on the first day with the preferred time', async ({
    account,
    menu,
    orders,
    page,
}) => {
    await account.makeAccount(MessageKind.SignInLinkNew);
    await account.open(PREFERENCES);
    const time = page.getByLabel('Voorkeur afhaaltijd');
    await expect(time.locator('option').first()).toHaveText('Geen voorkeur');
    const options = time.locator('option');
    const preferred =
        (await options
            .nth(Math.floor((await options.count()) / 2))
            .getAttribute('value')) ?? '';
    await time.selectOption(preferred);
    await account.button('Voorkeuren opslaan').click();
    await expect(page.getByText(SAVED).first()).toBeVisible();
    await page.reload();
    await expect(time).toHaveValue(preferred);

    const steps = new OrderSteps(page);
    await page.goto(dishPage(await menu.dish()));
    await steps.orderButton().click();
    await steps.cartHolds(1);
    const day = await orders.firstFreeDay(preferred);
    await page.goto('/afrekenen/');
    await expect(
        page.getByRole('radio', { name: dayInWords(day) }),
    ).toBeChecked();
    await expect(page.getByLabel('Tijdstip')).toHaveValue(preferred);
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
    async ({ account, menu, page }) => {
        const dish = await menu.dishWithAllergens();
        const avoided = allergensOf(dish);
        const email = await customerOfOldShop(account, dish);
        for (const address of PAGES) {
            await page.goto(address);
            await expect(question(page), address).toBeVisible();
            for (const { name } of avoided) {
                await expect(question(page)).toContainText(name);
            }
        }
        await expectWarning(page, dish, true);
        await page.goto(PREFERENCES);
        await expect(question(page)).toBeVisible();
        const kept = await readAllergens(email);
        expect(kept.allergens).toHaveLength(avoided.length);
        expect(kept.allergens_consent_at).toBeNull();
    },
);

test(
    '6.8 "yes" keeps the allergens with time and text, and asks no more',
    async ({ account, menu, page }) => {
        const dish = await menu.dishWithAllergens();
        const avoided = allergensOf(dish);
        const email = await customerOfOldShop(account, dish);
        await account.open();
        await question(page)
            .getByRole('button', { name: 'Ja, bewaar ze' })
            .click();
        await expect(
            page.getByText('Je allergenen blijven bewaard.').first(),
        ).toBeVisible();
        await expect(question(page)).toHaveCount(0);
        const kept = await readAllergens(email);
        expect(kept.allergens).toHaveLength(avoided.length);
        expect(kept.allergens_consent_at).not.toBeNull();
        expect(kept.allergens_consent_text).toContain(QUESTION);
        await account.open(PREFERENCES);
        await account.expectSignedIn();
        await expect(question(page)).toHaveCount(0);
        await expectWarning(page, dish, true);
    },
);

test(
    '6.8 "no" removes the allergens at once, and nothing warns',
    async ({ account, menu, page }) => {
        const dish = await menu.dishWithAllergens();
        const email = await customerOfOldShop(account, dish);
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
        await expectWarning(page, dish, false);
        await account.open();
        await account.expectSignedIn();
        await expect(question(page)).toHaveCount(0);
    },
);
