import { amountText } from '@minomarkt/shared/amounts';
import type { Page } from '@playwright/test';

import { expectAccessible } from '../fixtures/accessibility.ts';
import { hasMoved } from '../fixtures/ready.ts';
import { searchPage } from './catalogue-steps.ts';
import { openWindow, OrderSteps } from './order-steps.ts';
import { expect, test } from './own-menu.ts';
import { dishPage, packagePage } from './shop-data.ts';

const CATALOGUE = '/producten/';
const PHONE_WIDTH = 801;
const WAIT_MS = 1500;

const WAYS_TO_CLOSE: Readonly<
    Record<string, (steps: OrderSteps) => Promise<unknown>>
> = {
    Escape: ({ page }) => page.keyboard.press('Escape'),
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

const SWIPE = 500;
const SWIPE_STEPS = 12;

test('a card opens the window with everything about the dish', async ({
    menu,
    page,
}) => {
    const steps = new OrderSteps(page);
    const { dish, group } = await menu.dishWithChoice();
    const { name } = dish;
    const address = searchPage(dish);
    await page.goto(address);
    await page
        .getByRole('button', { name: `Bestellen ${name}` })
        .filter({ visible: true })
        .click();
    await steps.isReady();
    const title = steps.window.getByRole('heading', { name });
    await expect(title).toBeFocused();
    await expect(steps.group(group)).toBeVisible();
    await expect(page).toHaveURL(address);
    await expectAccessible(page);
});

for (const [way, close] of Object.entries(WAYS_TO_CLOSE)) {
    test(`closes with ${way} on the same page and place`, async ({
        own,
        page,
    }) => {
        const steps = new OrderSteps(page);
        await page.goto('/');
        await steps.open(dishPage(own.otherPizza));
        const place = await page.evaluate(() => scrollY);
        await close(steps);
        await steps.isGone();
        await expect(page).toHaveURL(dishPage(own.otherPizza));
        expect(await page.evaluate(() => scrollY)).toBe(place);
        await expect(steps.orderButton()).toBeFocused();
        await page.goBack();
        await expect(page).toHaveURL('/');
    });
}

test('ordering takes the step of the window away, and no other', async ({
    own,
    page,
}) => {
    const steps = new OrderSteps(page);
    await page.goto('/');
    await steps.open(dishPage(own.otherPizza));
    await steps.submit.click();
    await steps.isGone();
    await steps.cartHolds(1);
    await expect(page).toHaveURL(dishPage(own.otherPizza));
    await page.goBack();
    await expect(page).toHaveURL('/');
});

test('the link in the window opens the page of the dish', async ({
    menu,
    page,
}) => {
    const steps = new OrderSteps(page);
    const { dish } = await menu.dishWithChoice();
    const address = searchPage(dish);
    await page.goto(address);
    await page
        .getByRole('button', { name: `Bestellen ${dish.name}` })
        .filter({ visible: true })
        .click();
    await steps.isReady();
    await steps.window
        .locator(`a[href="${dishPage(dish)}"]`)
        .first()
        .click();
    await expect(page).toHaveURL(dishPage(dish));
    await steps.isGone();
    await page.goBack();
    await expect(page).toHaveURL(address);
});

test('opens again after going back and forward', async ({ own, page }) => {
    const steps = new OrderSteps(page);
    await page.goto('/');
    await steps.open(dishPage(own.otherPizza));
    await page.goBack();
    await steps.isGone();
    await page.goBack();
    await expect(page).toHaveURL('/');
    await page.goForward();
    await expect(page).toHaveURL(dishPage(own.otherPizza));
    await steps.isGone();
    await steps.orderButton().click();
    await steps.isReady();
});

test('closes when a phone swipes it down', async ({ own, page, viewport }) => {
    test.skip((viewport?.width ?? 0) >= PHONE_WIDTH, 'Only a phone swipes.');
    const steps = new OrderSteps(page);
    await steps.open(dishPage(own.otherPizza));
    await hasMoved(page);
    const box = await steps.window.boundingBox();
    const x = (box?.x ?? 0) + (box?.width ?? 0) / 2;
    const y = (box?.y ?? 0) + 8;
    const finger = await page.context().newCDPSession(page);
    await finger.send('Input.dispatchTouchEvent', {
        touchPoints: [{ x, y }],
        type: 'touchStart',
    });
    for (let step = 1; step <= SWIPE_STEPS; step += 1) {
        await finger.send('Input.dispatchTouchEvent', {
            touchPoints: [{ x, y: y + (SWIPE * step) / SWIPE_STEPS }],
            type: 'touchMove',
        });
    }
    await finger.send('Input.dispatchTouchEvent', {
        touchPoints: [],
        type: 'touchEnd',
    });
    await steps.isGone();
});

test('a dish without choices goes straight into the cart', async ({
    own,
    page,
}) => {
    const steps = new OrderSteps(page);
    await page.goto(dishPage(own.plain));
    await page
        .getByRole('button', { name: 'Verhogen' })
        .filter({ visible: true })
        .first()
        .click();
    await expect(
        page
            .getByText(amountText(2 * (own.plain.priceCents ?? 0)))
            .filter({ visible: true })
            .first(),
    ).toBeVisible();
    await steps.orderButton().click();
    await steps.cartHolds(2);
    await steps.isGone();
});

test('the same dish ordered twice from one page counts twice', async ({
    own,
    page,
}) => {
    const steps = new OrderSteps(page);
    await steps.open(dishPage(own.otherPizza));
    await steps.submit.click();
    await steps.isGone();
    await steps.cartHolds(1);
    await steps.orderButton().click();
    await steps.isReady();
    await steps.submit.click();
    await steps.isGone();
    await steps.cartHolds(2);
});

test('a dish is ordered with the keys only', async ({ own, page }) => {
    const steps = new OrderSteps(page);
    await page.goto(dishPage(own.pizza));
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

for (const kind of ['dish', 'package'] as const) {
    test(`a press before the page of a ${kind} has come to life opens the window`, async ({
        own,
        page,
    }) => {
        const steps = new OrderSteps(page);
        const address =
            kind === 'dish' ? dishPage(own.otherPizza) : packagePage(own.pair);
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

test('a slow window opens at once and waits softly', async ({ own, page }) => {
    await page.route('**/api/menu/dishes/*', async (route) => {
        await new Promise((resolve) => {
            setTimeout(resolve, WAIT_MS);
        });
        await route.continue();
    });
    const steps = new OrderSteps(page);
    await page.goto(dishPage(own.otherPizza));
    await steps.orderButton().click();
    await expect(steps.window.locator('[aria-busy=true]')).toBeVisible();
    await steps.isReady();
});

test('a window that cannot be loaded closes with a message', async ({
    own,
    page,
}) => {
    await page.route('**/api/menu/dishes/*', (route) =>
        route.fulfill({ status: 500 }),
    );
    const steps = new OrderSteps(page);
    await page.goto(dishPage(own.otherPizza));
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
    await page.goto('/pakketten/');
    const button = page
        .locator('[data-entered=waiting], [data-entered=entering]')
        .getByRole('button', { name: /^Stel samen/ })
        .first();
    await button.evaluate((element: HTMLElement) => {
        element.scrollIntoView({ behavior: 'instant', block: 'center' });
        element.click();
    });
    await steps.isReady();
});

test.describe('with reduced motion', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });

    test('the window opens and closes without moving', async ({
        own,
        page,
    }) => {
        const steps = new OrderSteps(page);
        await steps.open(dishPage(own.otherPizza));
        const moving = await steps.window.evaluate(
            (dialog) =>
                dialog.getAnimations({ subtree: true }).filter(({ effect }) => {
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
            await panel
                .or(page.getByRole('banner'))
                .getByRole('button', { exact: true, name: 'Sluiten' })
                .click();
            await expect(panel).toHaveCount(0);
            await page.goBack();
            await expect(page).toHaveURL('/');
        });
    }
});

test('the back button closes the search on a phone', async ({
    own,
    page,
    viewport,
}) => {
    test.skip((viewport?.width ?? 0) >= PHONE_WIDTH, 'Only on a phone.');
    await page.goto('/');
    await page.goto(dishPage(own.otherPizza));
    const field = page.getByRole('combobox');
    await page
        .getByRole('banner')
        .getByRole('button', { name: 'Zoeken' })
        .filter({ visible: true })
        .first()
        .click();
    await expect(field).toBeVisible();
    await page.goBack();
    await expect(field).toBeHidden();
    await expect(page).toHaveURL(dishPage(own.otherPizza));
});

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('a dish without choices can still be ordered', async ({
        own,
        page,
    }) => {
        await page.goto(dishPage(own.plain));
        await page
            .getByRole('button', { name: /^Bestellen/ })
            .filter({ visible: true })
            .first()
            .click();
        await expect(page).toHaveURL('/winkelmandje/');
        await expect(page.locator('#cart-lines > li')).toHaveCount(1);
    });
});
