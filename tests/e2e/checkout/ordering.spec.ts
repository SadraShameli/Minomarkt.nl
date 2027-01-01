import { PaymentChoice } from '@minomarkt/tests/fakes/mollie/store';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { inDatabase } from '../access/own-staff.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';
import { pressCounts } from '../fixtures/ready.ts';
import { expect, test } from '../fixtures/shop.ts';
import { OrderSteps } from '../menu/order-steps.ts';
import { dishPage } from '../menu/shop-data.ts';
import { CheckoutPage, Way } from './checkout-page.ts';

const NOTE = 'Zonder ui';
const CHECKOUT = '**/afrekenen/';
const ORDER_MARK = '"expectedTotalCents"';
const STILL = 2;
const FOLDING_MS = 900;

const Counted = z.object({ orders: z.int() });

function inventPhone(): string {
    return `06${String(Math.floor(10_000_000 + Math.random() * 89_999_999))}`;
}

async function ordersOf(phone: string): Promise<number> {
    const [row] = await inDatabase(
        (sql) => sql<unknown[]>`
            select count(*)::int as "orders" from "order" o
            join "order_address" a on a."id" = o."shipping_address_id"
            where a."phone" like ${`%${phone.slice(1)}`}
        `,
    );
    return Counted.parse(row).orders;
}

const ANSWERED_WITHIN_MS = 5000;

async function sendChanged(
    { page, submit }: CheckoutPage,
    before: RegExp,
    after: string,
): Promise<void> {
    await page.route(CHECKOUT, async (route) => {
        const body = route.request().postData();
        await (body?.includes(ORDER_MARK)
            ? route.continue({ postData: body.replace(before, () => after) })
            : route.fallback());
    });
    await expect(async () => {
        const answered = page.waitForResponse(
            (response) =>
                Boolean(response.request().postData()?.includes(ORDER_MARK)),
            { timeout: ANSWERED_WITHIN_MS },
        );
        await submit.click();
        await answered;
    }).toPass();
    await page.unroute(CHECKOUT);
}

async function loseTime(checkout: CheckoutPage): Promise<void> {
    await sendChanged(
        checkout,
        /"pickup":\{"day":"[^"]+"/,
        '"pickup":{"day":"2020-01-01"',
    );
    await expect(checkout.form.getByRole('alert').first()).toContainText(
        'Kies een ander tijdstip.',
    );
}

function totalsOn(page: Page): Promise<string[]> {
    return page
        .getByRole('main')
        .getByText(/€\d+,\d{2}/)
        .allInnerTexts();
}

test(
    'a guest orders with only a first name and a phone number',
    {
        annotation: {
            description: '1.4: start-contact.test.ts and details-part.test.tsx',
            type: 'scenario in a unit test',
        },
    },
    async ({ menu, page }) => {
        const checkout = new CheckoutPage(page);
        const phone = inventPhone();
        await checkout.start(await menu.dish());
        await expect(checkout.time).not.toHaveValue('');
        await checkout.fill();
        await expectAccessible(page);
        await checkout.phone.fill(phone);
        const number = await checkout.place();
        await checkout.isReceived();
        await expect(page.getByRole('main')).toContainText(number);
        await expectAccessible(page);
        await expect(page.getByRole('main')).toContainText(
            'Deze pagina is je bewijs, dus bewaar de link.',
        );
        await expect.poll(() => new OrderSteps(page).count()).toBe(0);
        const link = await page
            .getByText(
                /^https?:\/\/\S+\/bestelling-ontvangen\/\d+\/\?code=\S+$/,
            )
            .innerText();
        await page.context().clearCookies();
        await page.goto(link);
        await checkout.isReceived();
    },
);

test('an order with choices is paid online', async ({ menu, mollie, page }) => {
    const steps = new OrderSteps(page);
    await steps.open(dishPage((await menu.dishWithChoice()).dish));
    for (const group of await steps.window
        .locator('fieldset:has([role=radio])')
        .all()) {
        await group.getByRole('radio').last().click();
    }
    const extra = steps.window.getByRole('checkbox').first();
    if ((await extra.count()) > 0) {
        await extra.click();
    }
    await expectAccessible(page);
    await steps.send();
    await steps.cartHolds(1);

    const checkout = new CheckoutPage(page);
    await checkout.open();
    await checkout.fill(Way.Ideal);
    await expect(checkout.submit).toHaveText('Bestellen en betalen');
    await checkout.submit.click();
    await mollie.answer(PaymentChoice.Paid);
    await checkout.received();
    await checkout.isReceived();
});

test('typed details survive a reload at once, the box does not', async ({
    menu,
    page,
}) => {
    const checkout = new CheckoutPage(page);
    await checkout.start(await menu.dish());
    await checkout.chooseDay(1);
    await checkout.fill();
    await checkout.note.fill(NOTE);
    const chosen = await checkout.choices();
    await page.reload();
    await checkout.holds({ ...chosen, isConfirmed: false });
    await page.goto('/winkelmandje/');
    await expectAccessible(page);
    await checkout.open();
    await checkout.holds({ ...chosen, isConfirmed: false });
});

test('a refused order keeps every choice, the note and the box', async ({
    menu,
    page,
}) => {
    const checkout = new CheckoutPage(page);
    await checkout.start(await menu.dish());
    await checkout.fill();
    await checkout.note.fill(NOTE);
    const chosen = await checkout.choices();
    await loseTime(checkout);
    await checkout.holds(chosen);
    await expectAccessible(page);

    await checkout.open();
    await checkout.holds({ ...chosen, isConfirmed: false });

    await checkout.confirm();
    await checkout.order(await menu.dish({ place: 1 }));
    await checkout.open();
    await checkout.holds({ ...chosen, isConfirmed: false });
    await checkout.confirm();
    await checkout.place();
    await checkout.isReceived();
});

test('two quick presses give one order', async ({ menu, page }) => {
    const checkout = new CheckoutPage(page);
    const phone = inventPhone();
    await checkout.start(await menu.dish());
    await checkout.fill();
    await checkout.phone.fill(phone);
    await checkout.submit.dblclick();
    await checkout.received();
    expect(await ordersOf(phone)).toBe(1);
});

test('an answer that got lost is asked again and gives one order', async ({
    menu,
    page,
}) => {
    const checkout = new CheckoutPage(page);
    const phone = inventPhone();
    await checkout.start(await menu.dish());
    await checkout.fill();
    await checkout.phone.fill(phone);
    let isLost = false;
    await page.route(CHECKOUT, async (route) => {
        const isOrder = route.request().postData()?.includes(ORDER_MARK);
        if (isOrder && !isLost) {
            isLost = true;
            await route.fetch();
            await route.abort('connectionreset');
            return;
        }
        await route.fallback();
    });
    await checkout.place();
    expect(isLost).toBe(true);
    expect(await ordersOf(phone)).toBe(1);
});

for (const stage of ['before submission', 'after submission']) {
    test(`online checkout interrupted ${stage} creates one payment`, async ({
        menu,
        mollie,
        page,
    }) => {
        const checkout = new CheckoutPage(page);
        const phone = inventPhone();
        await checkout.start(await menu.dish());
        await checkout.fill(Way.Ideal);
        await checkout.phone.fill(phone);
        let interrupted = false;
        await page.route(CHECKOUT, async (route) => {
            const body = route.request().postData();
            if (!interrupted && body?.includes(ORDER_MARK)) {
                interrupted = true;
                if (stage === 'after submission') {
                    const response = await route.fetch();
                    expect(response.ok()).toBe(true);
                }
                await route.abort('connectionreset');
                return;
            }
            await route.fallback();
        });
        await checkout.submit.click();
        await mollie.answer(PaymentChoice.Paid);
        const number = await checkout.received();
        await checkout.isReceived();
        expect(interrupted).toBe(true);
        expect(await ordersOf(phone)).toBe(1);
        const [row] = await inDatabase(
            (sql) => sql<unknown[]>`
                select count(*)::int as attempts from mollie_payment p
                join order_record r using (order_id)
                where r.visible_number = ${Number(number)}
            `,
        );
        expect(row).toEqual({ attempts: 1 });
    });
}

test('going back to the checkout shows the order', async ({
    menu,
    mollie,
    page,
}) => {
    const checkout = new CheckoutPage(page);
    await checkout.start(await menu.dish());
    await checkout.fill(Way.Ideal);
    await checkout.submit.click();
    await mollie.answer(PaymentChoice.Canceled);
    const number = await checkout.received();
    await page.goto('/afrekenen/');
    expect(await checkout.received()).toBe(number);
    await expect(
        page.getByRole('heading', { name: 'Betaling niet gelukt' }),
    ).toBeVisible();
    await expect.poll(() => new OrderSteps(page).count()).toBe(1);
});

test('a changed price is shown first and ordered only after agreeing', async ({
    menu,
    page,
}) => {
    const checkout = new CheckoutPage(page);
    await checkout.start(await menu.dish());
    await checkout.fill();
    const sendOldTotal = () =>
        sendChanged(
            checkout,
            /"expectedTotalCents":\d+/,
            '"expectedTotalCents":1',
        );
    await sendOldTotal();
    const question = page.getByRole('alertdialog');
    await expect(question).toContainText('Je bestelling is gewijzigd');
    await question
        .getByRole('button', { name: 'Terug naar je bestelling' })
        .click();
    await expect(question).toHaveCount(0);
    await expect(checkout.box).toBeChecked();
    await expect(checkout.submit).toBeEnabled();
    await pressCounts(page);
    await sendOldTotal();
    await question
        .getByRole('button', { name: 'Bestellen en betalen bij afhalen' })
        .click();
    await checkout.received();
    await checkout.isReceived();
});

test('the marked step follows the page without a wheel, finger or key', async ({
    menu,
    page,
}) => {
    const checkout = new CheckoutPage(page);
    await checkout.start(await menu.dish());
    await checkout.marks('Gegevens');
    await page.evaluate(() => {
        window.scrollTo({
            behavior: 'smooth',
            top: document.documentElement.scrollHeight,
        });
    });
    await checkout.marks('Betaling');
    await checkout.steps.getByRole('link', { name: 'Gegevens' }).click();
    await checkout.marks('Gegevens');
});

test('the chosen way to pay stays in place when the card fields close', async ({
    menu,
    page,
}) => {
    const checkout = new CheckoutPage(page);
    await checkout.start(await menu.dish());
    const card = checkout.ways.getByRole('radio', { name: Way.Card });
    test.skip(
        await card.isDisabled(),
        'The pretend Mollie has no card fields.',
    );
    await checkout.choose(Way.Card);
    const fields = checkout.form.getByText('Veilig betalen via Mollie');
    await expect(fields).toBeVisible();
    const cash = checkout.ways.getByRole('radio', { name: Way.Cash });
    await cash.scrollIntoViewIfNeeded();
    const places = cash.evaluate(async (radio, duration) => {
        const seen: number[] = [];
        const start = performance.now();
        while (performance.now() - start < duration) {
            seen.push(radio.getBoundingClientRect().top);
            await new Promise(requestAnimationFrame);
        }
        return seen;
    }, FOLDING_MS);
    await cash.click();
    const [first = 0, ...others] = await places;
    expect(others.every((top) => Math.abs(top - first) <= STILL)).toBe(true);
    await expect(fields).toBeHidden();
});

test('window, cart, checkout and order agree on one total', async ({
    menu,
    page,
}) => {
    const steps = new OrderSteps(page);
    const { dish, group, labels } = await menu.dishWithChoice();
    await steps.open(dishPage(dish));
    await steps.choice(group, labels[0]).check();
    const [inWindow = ''] =
        /€\s?\d+,\d{2}/.exec(await steps.submit.innerText()) ?? [];
    expect(inWindow).not.toBe('');
    await steps.send();
    await steps.cartHolds(1);
    const checkout = new CheckoutPage(page);
    for (const address of ['/winkelmandje/', '/afrekenen/']) {
        await page.goto(address);
        await expect
            .poll(async () => (await totalsOn(page)).join(' '))
            .toContain(inWindow);
    }
    await checkout.fill();
    await checkout.place();
    await expect
        .poll(async () => (await totalsOn(page)).join(' '))
        .toContain(inWindow);
});

test('the whole checkout works with the keyboard', async ({ menu, page }) => {
    const checkout = new CheckoutPage(page);
    await checkout.start(await menu.dish());
    await checkout.firstName.focus();
    await page.keyboard.type('Noor');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(checkout.phone).toBeFocused();
    await page.keyboard.type('0612345678');
    const reach = async (isThere: () => Promise<boolean>): Promise<void> => {
        await expect(async () => {
            await page.keyboard.press('Tab');
            expect(await isThere()).toBe(true);
        }).toPass({ intervals: [0] });
    };
    const hasFocus = (selector: string) => () =>
        page.evaluate(
            (wanted) => document.activeElement?.matches(wanted) ?? false,
            selector,
        );
    await reach(hasFocus('[role=radio]'));
    const days = checkout.days.getByRole('radio');
    const chosen = await days.evaluateAll((items) =>
        items.findIndex((item) => item.getAttribute('aria-checked') === 'true'),
    );
    expect(chosen).toBeGreaterThanOrEqual(0);
    const next = (chosen + 1) % (await days.count());
    expect(next).not.toBe(chosen);
    await expect(days.nth(chosen)).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(days.nth(next)).toBeChecked();
    await reach(hasFocus('[role=radio]'));
    await page.keyboard.press('ArrowUp');
    await expect(
        checkout.ways.getByRole('radio', { name: Way.Cash }),
    ).toBeChecked();
    await reach(hasFocus('[role=checkbox]'));
    await page.keyboard.press('Space');
    await expect(checkout.box).toBeChecked();
    await reach(hasFocus('button[type=submit]'));
    await page.keyboard.press('Enter');
    await checkout.received();
    await checkout.isReceived();
});

test('a mistake goes to its field and is read out with it', async ({
    menu,
    page,
}) => {
    const checkout = new CheckoutPage(page);
    await checkout.start(await menu.dish());
    await checkout.submit.click();
    await expect(checkout.firstName).toBeFocused();
    await expect(checkout.firstName).toHaveAccessibleDescription(
        'Voornaam is een verplicht veld.',
    );
    await expect(checkout.box).toHaveAccessibleDescription(
        /Bevestig dat je begrijpt/,
    );
});

test('an empty cart leads to the food', async ({ page }) => {
    await page.goto('/afrekenen/');
    await expect(
        page.getByRole('heading', { name: 'Je winkelmandje is leeg' }),
    ).toBeVisible();
    await expect(
        page.getByRole('main').getByRole('link', { name: 'Eten bestellen' }),
    ).toHaveAttribute('href', '/producten/');
});
