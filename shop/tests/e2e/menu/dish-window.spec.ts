import type { Page } from '@playwright/test';

import { expectAccessible } from '../fixtures/accessibility.ts';
import { expect, test } from '../fixtures/shop.ts';
import { openWindow, OrderSteps } from './order-steps.ts';
import { dishOf, dishPage, packagePage } from './shop-data.ts';

const CATALOGUE = '/producten/';
const CATEGORY = '/product-category/proef-pizzas/';
const PHONE_WIDTH = 801;
const WAIT_MS = 1500;

const WAYS_TO_CLOSE: Readonly<
    Record<string, (steps: OrderSteps) => Promise<unknown>>
> = {
    'Escape': ({ page }) => page.keyboard.press('Escape'),
    'the back button': ({ page }) => page.goBack(),
    'the cross': ({ close }) => close.click(),
};

const PANELS: Readonly<Record<string, (page: Page) => Promise<void>>> = {
    categories: (page) =>
        page
            .getByRole('navigation', { name: 'Categorie, filters en zoeken' })
            .getByRole('button')
            .first()
            .click(),
    filters: (page) =>
        page
            .getByRole('navigation', { name: 'Categorie, filters en zoeken' })
            .getByRole('button', { name: /^Filter/ })
            .click(),
    menu: (page) =>
        page.getByRole('button', { exact: true, name: 'Menu' }).click(),
};

test('a card opens the window with everything about the dish', async ({
    page,
}) => {
    const steps = new OrderSteps(page);
    const { name, shortText } = dishOf('pizza-zonnewijzer');
    await page.goto(CATEGORY);
    await page
        .getByRole('button', { name: `Bestellen ${name}` })
        .filter({ visible: true })
        .click();
    await steps.isReady();
    const title = steps.window.getByRole('heading', { name });
    await expect(title).toBeFocused();
    await expect(steps.window).not.toContainText(shortText);
    await expect(steps.window).toContainText('Een verzonnen pizza met groente');
    await expect(steps.window).toContainText('Vegetarisch');
    await expect(steps.window).toContainText('Allergenen: Gluten, Melk');
    await expect(steps.group('Bodem')).toBeVisible();
    await expect(page).toHaveURL(CATEGORY);
    await expectAccessible(page);
});

for (const [way, close] of Object.entries(WAYS_TO_CLOSE)) {
    test(`closes with ${way} on the same page and place`, async ({ page }) => {
        const steps = new OrderSteps(page);
        await page.goto('/');
        await steps.open(dishPage('pizza-kompas'));
        const place = await page.evaluate(() => scrollY);
        await close(steps);
        await steps.isGone();
        await expect(page).toHaveURL(dishPage('pizza-kompas'));
        expect(await page.evaluate(() => scrollY)).toBe(place);
        await expect(steps.orderButton()).toBeFocused();
        await page.goBack();
        await expect(page).toHaveURL('/');
    });
}

test('opens again after going back and forward', async ({ page }) => {
    const steps = new OrderSteps(page);
    await page.goto('/');
    await steps.open(dishPage('pizza-kompas'));
    await page.goBack();
    await steps.isGone();
    await page.goBack();
    await expect(page).toHaveURL('/');
    await page.goForward();
    await expect(page).toHaveURL(dishPage('pizza-kompas'));
    await steps.isGone();
    await steps.orderButton().click();
    await steps.isReady();
});

test('closes when a phone swipes it down', async ({ page, viewport }) => {
    test.skip((viewport?.width ?? 0) >= PHONE_WIDTH, 'Only a phone swipes.');
    const steps = new OrderSteps(page);
    await steps.open(dishPage('pizza-kompas'));
    const box = await steps.window.boundingBox();
    const x = (box?.x ?? 0) + (box?.width ?? 0) / 2;
    const y = (box?.y ?? 0) + 8;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 500, { steps: 12 });
    await page.mouse.up();
    await steps.isGone();
});

test('a dish without choices goes straight into the cart', async ({
    page,
}) => {
    const steps = new OrderSteps(page);
    await page.goto(dishPage('burger-moestuin'));
    await page
        .getByRole('button', { name: 'Verhogen' })
        .filter({ visible: true })
        .first()
        .click();
    await expect(
        page.getByText('14,58').filter({ visible: true }).first(),
    ).toBeVisible();
    await steps.orderButton().click();
    await steps.cartHolds(2);
    await steps.isGone();
});

test('the same dish ordered twice from one page counts twice', async ({
    page,
}) => {
    const steps = new OrderSteps(page);
    await steps.open(dishPage('pizza-kompas'));
    await steps.submit.click();
    await steps.isGone();
    await steps.cartHolds(1);
    await steps.orderButton().click();
    await steps.isReady();
    await steps.submit.click();
    await steps.isGone();
    await steps.cartHolds(2);
});

test('a dish is ordered with the keys only', async ({ page }) => {
    const steps = new OrderSteps(page);
    await page.goto(dishPage('pizza-zonnewijzer'));
    await steps.orderButton().focus();
    await page.keyboard.press('Enter');
    await steps.isReady();
    await steps.choice('Bodem', 'Gevulde rand').focus();
    await page.keyboard.press('ArrowUp');
    await expect(steps.choice('Bodem', 'Dik')).toBeChecked();
    await steps.submit.focus();
    await page.keyboard.press('Enter');
    await steps.isGone();
    await steps.cartHolds(1);
});

for (const address of [dishPage('pizza-kompas'), packagePage('gezin')]) {
    test(`a press before ${address} has come to life opens the window`, async ({
        page,
    }) => {
        const steps = new OrderSteps(page);
        await page.goto(address, { waitUntil: 'commit' });
        const button = steps.orderButton();
        await button.waitFor();
        const place = await button.boundingBox();
        expect(place).not.toBeNull();
        const { height = 0, width = 0, x = 0, y = 0 } = place ?? {};
        await page.mouse.click(x + width / 2, y + height / 2);
        await steps.isReady();
    });
}

test('a slow window opens at once and waits softly', async ({ page }) => {
    await page.route('**/api/menu/dishes/*', async (route) => {
        await new Promise((resolve) => {
            setTimeout(resolve, WAIT_MS);
        });
        await route.continue();
    });
    const steps = new OrderSteps(page);
    await page.goto(dishPage('pizza-kompas'));
    await steps.orderButton().click();
    await expect(steps.window.locator('[aria-busy=true]')).toBeVisible();
    await steps.isReady();
});

test('a window that cannot be loaded closes with a message', async ({
    page,
}) => {
    await page.route('**/api/menu/dishes/*', (route) =>
        route.fulfill({ status: 500 }),
    );
    const steps = new OrderSteps(page);
    await page.goto(dishPage('pizza-kompas'));
    await steps.orderButton().click();
    await expect(
        page.getByText(/kon niet worden geladen|Er ging iets mis/).first(),
    ).toBeVisible();
    await steps.isGone();
});

test('a card that is still sliding in opens at the first tap', async ({
    page,
    viewport,
}) => {
    test.skip((viewport?.width ?? 0) >= PHONE_WIDTH, 'As on a phone.');
    const steps = new OrderSteps(page);
    await page.goto(CATEGORY);
    const button = page
        .locator('[data-entered=waiting], [data-entered=entering]')
        .getByRole('button', { name: /^Bestellen/ })
        .first();
    await button.evaluate((element) => {
        element.scrollIntoView({ behavior: 'instant', block: 'center' });
        element.click();
    });
    await steps.isReady();
});

test.describe('with reduced motion', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });

    test('the window opens and closes without moving', async ({ page }) => {
        const steps = new OrderSteps(page);
        await steps.open(dishPage('pizza-kompas'));
        const moving = await steps.window.evaluate(
            (dialog) =>
                dialog
                    .getAnimations({ subtree: true })
                    .filter(({ effect }) => {
                        const { duration } = effect?.getTiming() ?? {};
                        return Number(duration) > 1;
                    }).length,
        );
        expect(moving).toBe(0);
        await steps.close.click();
        await steps.isGone();
    });
});

test.describe('panels on a phone', () => {
    test.beforeEach(({ viewport }) => {
        test.skip((viewport?.width ?? 0) >= PHONE_WIDTH, 'Only on a phone.');
    });

    for (const [name, open] of Object.entries(PANELS)) {
        test(`the back button closes the ${name}`, async ({ page }) => {
            const panel = openWindow(page);
            await page.goto('/');
            await page.goto(CATALOGUE);
            await open(page);
            await expect(panel).toBeVisible();
            await page.goBack();
            await expect(panel).toHaveCount(0);
            await expect(page).toHaveURL(CATALOGUE);
            await open(page);
            await expect(panel).toBeVisible();
            await panel.getByRole('button', { name: 'Sluiten' }).click();
            await expect(panel).toHaveCount(0);
            await page.goBack();
            await expect(page).toHaveURL('/');
        });
    }
});

test('the back button closes the search on a phone', async ({
    page,
    viewport,
}) => {
    test.skip((viewport?.width ?? 0) >= PHONE_WIDTH, 'Only on a phone.');
    await page.goto('/');
    await page.goto(dishPage('pizza-kompas'));
    const field = page.getByRole('banner').getByRole('combobox');
    await page
        .getByRole('banner')
        .getByRole('button', { name: 'Zoeken' })
        .filter({ visible: true })
        .first()
        .click();
    await expect(field).toBeVisible();
    await page.goBack();
    await expect(field).toBeHidden();
    await expect(page).toHaveURL(dishPage('pizza-kompas'));
});

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('a dish without choices can still be ordered', async ({ page }) => {
        await page.goto(dishPage('burger-moestuin'));
        await page
            .getByRole('button', { name: /^Bestellen/ })
            .filter({ visible: true })
            .first()
            .click();
        await expect(page).toHaveURL(dishPage('burger-moestuin'));
        await new OrderSteps(page).cartHolds(1);
    });
});
