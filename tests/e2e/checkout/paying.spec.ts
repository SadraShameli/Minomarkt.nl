import { WayToPay } from '@minomarkt/shared/values/order';
import { PaymentChoice } from '@minomarkt/tests/fakes/mollie/store';
import type { Page } from '@playwright/test';

import { CartPage } from '../cart/cart-page.ts';
import { MolliePage } from '../fixtures/mollie.ts';
import { expect, test } from '../fixtures/shop.ts';
import { openStore, type Store } from '../fixtures/store.ts';
import { OrderSteps } from '../menu/order-steps.ts';
import { CheckoutPage, Way } from './checkout-page.ts';
import { OrderPage, OrderTitle } from './order-page.ts';

const LONG = 420_000;
const LOOK_MS = 200;
const PAUSE_MS = 1000;
const SLOW_MS = 1500;
const TICK_MS = 10;

let store: Store;

test.beforeEach(async ({ playwright }) => {
    store = await openStore(playwright);
});

test.afterEach(async () => {
    await store.close();
});

test('a failed payment is paid again, and the dishes stay until then', async ({
    menu,
    mollie,
    page,
}) => {
    const checkout = new CheckoutPage(page);
    const order = new OrderPage(page);
    const cart = new OrderSteps(page);
    await checkout.start(await menu.dish());
    await checkout.fill(Way.Ideal);
    await checkout.submit.click();
    await mollie.answer(PaymentChoice.Failed);
    const number = await checkout.received();
    await order.says(OrderTitle.Failed);
    await expect(order.main).toContainText(
        /We houden je afhaalmoment vast tot \d{2}:\d{2}\./,
    );
    await expect.poll(() => cart.count()).toBe(1);

    await order.link('Opnieuw betalen').click();
    await order.payWith(Way.Ideal);
    await mollie.answer(PaymentChoice.Paid);
    expect(await checkout.received()).toBe(number);
    await order.says(OrderTitle.Placed);
    await expect.poll(() => cart.count()).toBe(0);
});

test('a stopped payment is changed to paying in the shop', async ({
    menu,
    mollie,
    page,
}) => {
    const checkout = new CheckoutPage(page);
    const order = new OrderPage(page);
    await checkout.start(await menu.dish());
    await checkout.fill(Way.Ideal);
    await checkout.submit.click();
    await mollie.answer(PaymentChoice.Canceled);
    await checkout.received();
    await order.link('Contant of anders betalen').click();
    await order.ways.getByRole('radio', { name: Way.Cash }).click();
    await expect(order.payButton).toHaveText('Bestelling bevestigen');
    await order.payButton.click();
    await order.says(OrderTitle.Placed);
    await expect(order.main).toContainText('als je je bestelling ophaalt.');
});

test('a change in the cart after a failed payment opens it again', async ({
    menu,
    mollie,
    page,
}) => {
    const checkout = new CheckoutPage(page);
    const order = new OrderPage(page);
    await checkout.start(await menu.dish());
    await checkout.fill(Way.Ideal);
    await checkout.submit.click();
    await mollie.answer(PaymentChoice.Failed);
    await checkout.received();
    const address = page.url();
    await checkout.order(await menu.dish({ place: 1 }));
    await order.open({ address });
    await order.says(OrderTitle.Cancelled);
    await expect.poll(() => new OrderSteps(page).count()).toBe(2);
});

test.describe('a second tab while the first one is paying', () => {
    let second: Page;

    test.beforeEach(async ({ menu, page }) => {
        const checkout = new CheckoutPage(page);
        await checkout.start(await menu.dish());
        await checkout.fill(Way.Ideal);
        await checkout.submit.click();
        await page.waitForURL((address) => address.pathname.includes('/pay/'));
        second = await page.context().newPage();
        await new CartPage(second).open();
        await second
            .getByRole('main')
            .getByRole('button', { name: 'Verhogen' })
            .first()
            .click();
        await expect(second.getByRole('alertdialog')).toContainText(
            'Wil je die annuleren en je winkelmandje aanpassen?',
        );
    });

    test('goes on paying, and the order stays', async ({ mollie, page }) => {
        await second
            .getByRole('alertdialog')
            .getByRole('button', { name: 'Verder met betalen' })
            .click();
        await new OrderPage(second).says(OrderTitle.Open);
        await mollie.answer(PaymentChoice.Paid);
        await new OrderPage(page).says(OrderTitle.Placed);
    });

    test('changes nothing when the question is closed', async ({
        mollie,
        page,
    }) => {
        await second.keyboard.press('Escape');
        await expect(second.getByRole('alertdialog')).toHaveCount(0);
        await expect.poll(() => new OrderSteps(second).count()).toBe(1);
        await mollie.answer(PaymentChoice.Paid);
        await new OrderPage(page).says(OrderTitle.Placed);
    });

    test('changes the cart after a yes', async () => {
        await second
            .getByRole('alertdialog')
            .getByRole('button', { name: 'Annuleren en aanpassen' })
            .click();
        await expect.poll(() => new OrderSteps(second).count()).toBe(2);
        await expect(second.getByRole('alertdialog')).toHaveCount(0);
    });
});

test('nothing of the form changes while the order is placed', async ({
    menu,
    mollie,
    page,
}) => {
    const checkout = new CheckoutPage(page);
    await checkout.start(await menu.dish());
    await checkout.fill(Way.Ideal);
    await page.route('**/afrekenen/', async (route) => {
        await new Promise((resolve) => {
            setTimeout(resolve, SLOW_MS);
        });
        await route.fallback();
    });
    await checkout.submit.click();
    await expect(checkout.form).toHaveAttribute('aria-busy', 'true');
    await expect(page.locator('[inert]').getByLabel('Opmerkingen')).toHaveCount(
        1,
    );
    await mollie.answer(PaymentChoice.Paid);
    await new OrderPage(page).says(OrderTitle.Placed);
});

test('"Bestelling wijzigen" brings everything back to the cart', async ({
    menu,
    mollie,
    page,
}) => {
    const checkout = new CheckoutPage(page);
    const order = new OrderPage(page);
    await checkout.start(await menu.dish());
    await checkout.note.fill('Zonder ui');
    await checkout.fill(Way.Ideal);
    await checkout.submit.click();
    await mollie.answer(PaymentChoice.Failed);
    const number = await checkout.received();
    await order.button('Bestelling wijzigen').click();
    await page.waitForURL('**/winkelmandje/');
    await expect.poll(() => new OrderSteps(page).count()).toBe(1);
    await checkout.open();
    await expect(checkout.firstName).toHaveValue('Noor');
    await expect(checkout.note).toHaveValue('Zonder ui');
    await checkout.choose(Way.Cash);
    await checkout.confirm();
    expect(await checkout.place()).not.toBe(number);
    await checkout.isReceived();
});

test('"Bestelling wijzigen" shows an order that was paid meanwhile', async ({
    newVisitor,
    page,
}) => {
    const placed = await store.order(WayToPay.Online);
    const order = new OrderPage(page);
    await page.clock.install();
    await order.open(placed);
    await order.says(OrderTitle.Open);
    await page.clock.pauseAt(Date.now() + PAUSE_MS);
    const bank = await newVisitor();
    await bank.goto(placed.payAddress ?? '');
    await new MolliePage(bank).answer(PaymentChoice.Paid);
    await order.button('Bestelling wijzigen').click();
    await expect(async () => {
        await page.clock.runFor(TICK_MS);
        await order.says(OrderTitle.Placed, LOOK_MS);
    }).toPass({ timeout: 10_000 });
});

test('an order for the shop stays received when paying online stops', async ({
    mollie,
    page,
}) => {
    const placed = await store.order(WayToPay.Cash);
    const order = new OrderPage(page);
    await order.open(placed);
    await order.link('Nu online betalen').click();
    await expect(order.payButton).toHaveText('Nu betalen');
    await expect(order.ways.getByRole('radio', { name: Way.Cash })).toHaveCount(
        0,
    );
    await order.payWith(Way.Ideal);
    await mollie.answer(PaymentChoice.Canceled);
    await order.says(OrderTitle.Placed);
    await expect(order.main).toContainText('Online betalen is niet gelukt.');

    await order.link('Nu online betalen').click();
    await order.payWith(Way.Ideal);
    await mollie.answer(PaymentChoice.Paid);
    await order.says(OrderTitle.Placed);
    await expect(order.link('Nu online betalen')).toHaveCount(0);
    await expect(order.main).not.toContainText('Je online betaling loopt nog.');
});

test(
    'an order whose time to pay ended is still confirmed or paid',
    {
        annotation: [
            {
                description: '3.5, the time is gone: paying-again.test.ts',
                type: 'scenario in another test',
            },
            {
                description: '3.6: order-state.test.ts, rows 12 and 13',
                type: 'scenario in a unit test',
            },
        ],
    },
    async ({ mollie, page }) => {
        test.setTimeout(LONG);
        const order = new OrderPage(page);
        await order.endHold(
            await store.order(WayToPay.Online, {
                chooseTime: (times) => times.at(-1),
            }),
        );
        await order.link('Contant of anders betalen').click();
        await order.payWith(Way.Cash);
        await order.says(OrderTitle.Placed);

        await order.endHold(
            await store.order(WayToPay.Online, {
                chooseTime: (times) => times.at(-1),
            }),
        );
        await order.link('Opnieuw betalen').click();
        await order.payWith(Way.Ideal);
        await mollie.answer(PaymentChoice.Paid);
        await order.says(OrderTitle.Placed);
    },
);

test(
    'the page waits when Mollie gives no answer, and the order is there',
    {
        annotation: [
            {
                description: '3.7, no second payment: paying-again.test.ts',
                type: 'scenario in another test',
            },
            {
                description: '3.8: order-conditions.test.ts',
                type: 'scenario in a unit test',
            },
            {
                description: '3.9: ordering.spec.ts, a changed price',
                type: 'scenario in another test',
            },
        ],
    },
    async ({ mollie, page }) => {
        const placed = await store.order(WayToPay.Online);
        const order = new OrderPage(page);
        await page.goto(placed.payAddress ?? '');
        test.skip(
            page.url().includes('mollie.com'),
            'The real Mollie always answers.',
        );
        await mollie.answer(PaymentChoice.NoAnswer);
        await order.says(OrderTitle.Open);
        await expect(order.main).toContainText(`#${placed.number}`);
        await expect(order.link('Pagina vernieuwen')).toBeVisible();
    },
);

test('old words in a pay link change nothing', async ({ page }) => {
    const placed = await store.order(WayToPay.Online);
    const link = new URL(
        placed.address.replace('bestelling-ontvangen', 'betalen'),
        'https://shop.example.test',
    );
    link.searchParams.set('pay_for_order', 'true');
    await page.goto(`${link.pathname}${link.search}`);
    await expect(
        page.getByRole('heading', { level: 1, name: 'Betaling afronden' }),
    ).toBeVisible();
    await expect(new OrderPage(page).payButton).toBeEnabled();
});

test('a pay link with nothing to pay shows the order', async ({
    mollie,
    page,
}) => {
    const placed = await store.order(WayToPay.Online);
    await page.goto(placed.payAddress ?? '');
    await mollie.answer(PaymentChoice.Paid);
    const order = new OrderPage(page);
    await order.says(OrderTitle.Placed);
    await page.goto(placed.address.replace('bestelling-ontvangen', 'betalen'));
    await page.waitForURL('**/bestelling-ontvangen/**');
    await order.says(OrderTitle.Placed);
});
