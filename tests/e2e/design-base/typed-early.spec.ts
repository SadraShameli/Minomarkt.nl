import type { Locator, Page } from '@playwright/test';

import { CartPage } from '../cart/cart-page.ts';
import { CheckoutPage } from '../checkout/checkout-page.ts';
import { expect, test } from '../fixtures/shop.ts';
import { chooseBefore, NOTHING } from '../measuring/visit.ts';
import { formWith, inDays } from '../requests/requests.ts';

const SCRIPTS = '**/_next/static/**/*.js*';
const PIECES = 3;
const TYPED = 'kip';

async function holdScripts(page: Page): Promise<() => void> {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    await page.route(SCRIPTS, async (route) => {
        await promise;
        await route.fallback();
    });
    return () => {
        resolve(undefined);
    };
}

function noteLostFocus(): void {
    let last: EventTarget | null = null;
    document.addEventListener('focusin', ({ target }) => {
        last = target;
    });
    new MutationObserver(() => {
        if (
            last instanceof HTMLInputElement &&
            !last.isConnected &&
            document.activeElement === document.body
        ) {
            document.documentElement.dataset.lostFocus = last.name;
        }
    }).observe(document, { childList: true, subtree: true });
}

const SWAPPED_FIELDS = [
    {
        address: '/zoeken/',
        fieldOn: (page: Page): Locator =>
            page.getByRole('main').locator('input[type=search]'),
        name: 'search field',
    },
    {
        address: '/contact/',
        fieldOn: (page: Page): Locator =>
            page.getByRole('contentinfo').getByLabel('E-mailadres'),
        name: 'newsletter field',
    },
] as const;

test.beforeEach(async ({ context }) => {
    await chooseBefore(context, NOTHING);
});

test('a code that was typed before the page works is used', async ({
    menu,
    page,
}) => {
    const cart = new CartPage(page);
    await cart.addDish(await menu.dish());
    const letGo = await holdScripts(page);
    await page.goto('/winkelmandje/', { waitUntil: 'commit' });
    const field = cart.overview().getByRole('textbox', {
        name: 'Kortingscode',
    });
    await field.fill('BESTAATNIET');
    await cart.overview().getByRole('button', { name: 'Toepassen' }).click();
    letGo();
    await expect(cart.overview().getByRole('alert')).toContainText(
        /BESTAATNIET/i,
    );
    await expect(field).toHaveValue('BESTAATNIET');
});

test('an amount that was typed before the page works counts', async ({
    menu,
    page,
}) => {
    const cart = new CartPage(page);
    const dish = await menu.dish();
    await cart.addDish(dish);
    const letGo = await holdScripts(page);
    await page.goto('/winkelmandje/', { waitUntil: 'commit' });
    await cart.setAmount(cart.line(dish.name), PIECES);
    letGo();
    await cart.holds(PIECES);
    await expect(cart.amount(cart.line(dish.name))).toHaveValue(String(PIECES));
});

test('a time and a name from before the page works stay', async ({
    menu,
    page,
}) => {
    const checkout = new CheckoutPage(page);
    await checkout.order(await menu.dish());
    const letGo = await holdScripts(page);
    await page.goto('/afrekenen/', { waitUntil: 'commit' });
    await checkout.firstName.fill('Noor');
    const start = await checkout.time
        .locator('option:enabled:not([value=""]):not(:checked)')
        .last()
        .getAttribute('value');
    await checkout.time.focus();
    await page.keyboard.type(start ?? '');
    await expect(checkout.time).toHaveValue(start ?? '');
    letGo();
    await page.waitForLoadState('load');
    await page.waitForResponse(
        (answer) => answer.request().method() === 'POST',
    );
    await expect(checkout.firstName).toHaveValue('Noor');
    await expect(checkout.time).toHaveValue(start ?? '');
    await page.reload();
    await expect(checkout.time).toHaveValue(start ?? '');
});

test('a date that was typed before the form works stays', async ({ page }) => {
    const letGo = await holdScripts(page);
    await page.goto('/catering/', { waitUntil: 'commit' });
    const form = formWith(page, 'Aanvraag versturen');
    const date = form.getByLabel('Datum');
    const day = inDays(10);
    await date.fill(day);
    letGo();
    await form.getByRole('button', { name: 'Aanvraag versturen' }).click();
    await expect(form.getByText('Naam is een verplicht veld.')).toBeVisible();
    await expect(date).toHaveValue(day);
    await expect(form.getByText('Datum is een verplicht veld.')).toHaveCount(0);
});

for (const { address, fieldOn, name } of SWAPPED_FIELDS) {
    test(`the ${name} keeps the focus when the rest of it arrives`, async ({
        page,
    }) => {
        await page.addInitScript(noteLostFocus);
        await page.goto(address);
        const field = fieldOn(page);
        const plain = await field.elementHandle();
        await field.focus();
        await expect
            .poll(() => plain.evaluate((element) => element.isConnected))
            .toBe(false);
        await expect(page.locator('html')).not.toHaveAttribute(
            'data-lost-focus',
        );
        await page.keyboard.type(TYPED);
        await expect(field).toHaveValue(TYPED);
    });
}
