import type { Locator, Page } from '@playwright/test';

import { CheckoutPage, Way } from '../checkout/checkout-page.ts';
import { hasMoved, openReady } from '../fixtures/ready.ts';
import { expect, test } from '../fixtures/shop.ts';
import { chooseBefore, NOTHING } from '../measuring/visit.ts';
import { openWindow } from '../menu/order-steps.ts';

const SLOW_MS = 450;
const SMALL = 6;
const FAR = 90;
const PANEL = '[data-slot=navigation-menu-popup]';

const PRESSES = [
    { name: 'a quick press', pause: 0 },
    { name: 'a slow press', pause: SLOW_MS },
] as const;

async function centreOf(part: Locator) {
    await expect(() => part.scrollIntoViewIfNeeded({ timeout: 1000 })).toPass();
    await hasMoved(part.page());
    const box = await part.boundingBox();
    if (box === null) {
        throw new Error('The part has no place on the page.');
    }
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function press(
    part: Locator,
    pause: number,
    hasTouch: boolean,
): Promise<void> {
    const point = await centreOf(part);
    const page = part.page();
    if (!hasTouch) {
        await page.mouse.click(point.x, point.y, { delay: pause });
        return;
    }
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', {
        touchPoints: [point],
        type: 'touchStart',
    });
    await new Promise((resolve) => {
        setTimeout(resolve, pause);
    });
    await session.send('Input.dispatchTouchEvent', {
        touchPoints: [],
        type: 'touchEnd',
    });
}

function openedBy(page: Page, name: string): Locator {
    return name === 'Taal'
        ? page.getByRole('banner').getByRole('list', { name })
        : openWindow(page).or(page.locator(PANEL)).first();
}

test.beforeEach(async ({ context }) => {
    await chooseBefore(context, NOTHING);
});

for (const { name, pause } of PRESSES) {
    for (const opener of ['Menu', 'Taal', 'Zoeken']) {
        test(`${name} on ${opener} opens it, and it stays`, async ({
            hasTouch,
            page,
        }) => {
            await openReady(page, '/contact/');
            const opened = openedBy(page, opener);
            await expect(opened).toBeHidden();
            await press(
                page
                    .getByRole('banner')
                    .getByRole('button', { name: new RegExp(opener) })
                    .first(),
                pause,
                hasTouch,
            );
            await expect(opened).toBeVisible();
            await hasMoved(page);
            await expect(opened).toBeVisible();
        });
    }

    test(`${name} opens the times and chooses none`, async ({
        hasTouch,
        menu,
        page,
    }) => {
        const checkout = new CheckoutPage(page);
        await checkout.order(await menu.dish());
        await openReady(page, '/afrekenen/');
        const before = await checkout.time.inputValue();
        await press(checkout.time, pause, hasTouch);
        const chosen = checkout.time.locator('option:checked');
        await expect(chosen).toBeVisible();
        await hasMoved(page);
        await expect(chosen).toBeVisible();
        await expect(checkout.time).toHaveValue(before);
    });

    test(`${name} opens the calendar, and a day is chosen in it`, async ({
        hasTouch,
        page,
    }) => {
        await openReady(page, '/catering/');
        const date = page
            .getByRole('main')
            .getByRole('textbox', { name: 'Datum' })
            .last();
        await press(date, pause, hasTouch);
        const calendar = page.getByRole('dialog', { name: 'Datum' });
        await expect(calendar).toBeVisible();
        await hasMoved(page);
        await expect(calendar).toBeVisible();
        await press(
            calendar.locator('td button:enabled').last(),
            pause,
            hasTouch,
        );
        await expect(calendar).toBeHidden();
        await expect(date).not.toHaveValue('');
    });
}

test.describe('a card in a row', () => {
    async function openRow(page: Page): Promise<Locator> {
        await openReady(page, '/');
        const link = page
            .locator('main [data-slot="carousel-item"] a[href^="/"]')
            .filter({ visible: true })
            .first();
        await expect(link).toBeAttached();
        return link;
    }

    test('opens with a press', async ({ hasTouch, page }) => {
        const link = await openRow(page);
        const address = (await link.getAttribute('href')) ?? '';
        await press(link, 0, hasTouch);
        await page.waitForURL(`**${address}`);
    });

    test('opens when the finger trembled', async ({ page }) => {
        const link = await openRow(page);
        const address = (await link.getAttribute('href')) ?? '';
        const { x, y } = await centreOf(link);
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x - SMALL, y);
        await page.mouse.up();
        await page.waitForURL(`**${address}`);
    });

    test('stays closed after a swipe that ends where it began', async ({
        page,
    }) => {
        const link = await openRow(page);
        const before = page.url();
        const { x, y } = await centreOf(link);
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x - FAR, y, { steps: 8 });
        await page.mouse.move(x, y, { steps: 8 });
        await page.mouse.up();
        await hasMoved(page);
        expect(page.url()).toBe(before);
    });
});

test('a press on the words beside a box or a circle counts once', async ({
    hasTouch,
    menu,
    page,
}) => {
    const checkout = new CheckoutPage(page);
    await checkout.order(await menu.dish());
    await openReady(page, '/afrekenen/');
    const cash = checkout.ways.getByText(Way.Cash);
    await press(cash, 0, hasTouch);
    await expect(
        checkout.ways.getByRole('radio', { name: Way.Cash }),
    ).toBeChecked();
    await press(
        checkout.form.getByText(/zelf moet ophalen/).first(),
        0,
        hasTouch,
    );
    await expect(checkout.box).toBeChecked();
});
