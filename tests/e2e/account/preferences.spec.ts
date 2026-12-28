import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import type { Page } from '@playwright/test';

import { allergensOf } from '../fixtures/found-menu.ts';
import { OrderSteps } from '../menu/order-steps.ts';
import { dishPage } from '../menu/shop-data.ts';
import type { AccountPage } from './account-page.ts';
import { dayInWords, expect, test } from './customer-orders.ts';
import { keepAllergensWithoutConsent, readAllergens } from './customer-rows.ts';

const PREFERENCES = '/account/voorkeuren/';
const SAVED = 'Voorkeuren opgeslagen.';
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

async function customerWithoutConsent(
    account: AccountPage,
    dish: Dish,
): Promise<string> {
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    await keepAllergensWithoutConsent(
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
    const time = page
        .getByLabel('Voorkeur afhaaltijd')
        .filter({ visible: true });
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
    await account.button('Voorkeuren opslaan').press('Enter');
    await expect(page.getByText(SAVED).first()).toBeVisible();
    await page.reload();
    await expect(reminder).not.toBeChecked();
    await expect(reviews).toBeChecked();
});

test('6.7 allergens kept without consent warn, and no page asks', async ({
    account,
    menu,
    page,
}) => {
    const dish = await menu.dishWithAllergens();
    const avoided = allergensOf(dish);
    const email = await customerWithoutConsent(account, dish);
    await expectWarning(page, dish, true);
    await account.open(PREFERENCES);
    for (const { name } of avoided) {
        await expect(
            page.getByRole('checkbox', { exact: true, name }),
        ).toBeChecked();
    }
    await account.button('Allergenen opslaan').click();
    await expect(
        page.getByText('Je allergenen zijn opgeslagen.').first(),
    ).toBeVisible();
    const kept = await readAllergens(email);
    expect(kept.allergens).toHaveLength(avoided.length);
    expect(kept.allergens_consent_at).not.toBeNull();
    expect(kept.allergens_consent_text).toContain('mogen we ze');
});

test('6.8 withdrawing removes the allergens at once, and nothing warns', async ({
    account,
    menu,
    page,
}) => {
    const dish = await menu.dishWithAllergens();
    const email = await customerWithoutConsent(account, dish);
    await account.open(PREFERENCES);
    await account.button('Toestemming intrekken').click();
    await expect(
        page
            .getByText(
                'Je allergenen zijn verwijderd. We waarschuwen je niet meer.',
            )
            .first(),
    ).toBeVisible();
    expect((await readAllergens(email)).allergens ?? []).toEqual([]);
    await expectWarning(page, dish, false);
});

test('an account page stands still from its first moment', async ({
    account,
    page,
}) => {
    await account.makeAccount(MessageKind.SignInLinkNew);
    await page.addInitScript(() => {
        const heights: number[] = [];
        const look = (): void => {
            const opening = document.querySelector('main [data-tone]');
            const { height = 0 } = opening?.getBoundingClientRect() ?? {};
            if (height > 0 && heights.at(-1) !== Math.round(height)) {
                heights.push(Math.round(height));
                document.documentElement.dataset.heights = heights.join(' ');
            }
            requestAnimationFrame(look);
        };
        look();
    });
    for (const address of PAGES) {
        await page.goto(address);
        await account.expectSignedIn();
        const heights = await page.locator('html').getAttribute('data-heights');
        expect(heights?.split(' '), address).toHaveLength(1);
    }
});
