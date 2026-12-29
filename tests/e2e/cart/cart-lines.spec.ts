import { amountText } from '@minomarkt/shared/amounts';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';

import { AccountPage } from '../account/account-page.ts';
import { openReady } from '../fixtures/ready.ts';
import { readSetting, secureSite } from '../fixtures/settings.ts';
import { OrderSteps } from '../menu/order-steps.ts';
import { dishPage, ONE_PROJECT } from '../menu/shop-data.ts';
import { expect, test } from '../pages/catalogue.ts';
import { CART, CartPage, CHECKOUT } from './cart-page.ts';
import {
    makeCoupon,
    REST_AFTER_PRESS_MS,
    TWO_EUROS,
} from './discount-steps.ts';

const SLOW_MS = 1500;

async function applyCoupon(cart: CartPage, code: string): Promise<void> {
    const overview = cart.overview();
    await overview.getByRole('textbox', { name: 'Kortingscode' }).fill(code);
    await overview.getByRole('button', { name: 'Toepassen' }).click();
    await expect(
        overview.getByRole('button', {
            name: `Verwijder Kortingscode ${code}`,
        }),
    ).toBeVisible();
}

test('1.1 a message and the number in the header follow a new dish', async ({
    menu,
    page,
}) => {
    const cart = new CartPage(page);
    const dish = await menu.dish();
    const { name } = dish;
    await openReady(page, dishPage(dish));
    await new OrderSteps(page).orderButton().click();
    await cart.holds(1);
    const message = cart.message(`${name} toegevoegd aan winkelmandje`);
    await expect(message).toBeVisible();
    await expect(page.locator('header a[href="/winkelmandje/"]')).toContainText(
        '1 product',
    );
    await message.getByRole('link', { name: 'Winkelmandje bekijken' }).click();
    await expect(page).toHaveURL(CART);
    await expect(cart.line(dish.name)).toBeVisible();
});

test('1.2 equal dishes become one line, other choices their own', async ({
    menu,
    page,
}) => {
    const cart = new CartPage(page);
    const { dish, group, labels } = await menu.dishWithChoice();
    const [first, second] = labels;
    await cart.addDish(dish, { group, label: first });
    await cart.addDish(dish, { group, label: first });
    await cart.addDish(dish, { group, label: second });
    await cart.open();
    await expect(cart.lines).toHaveCount(2);
    await expect(cart.amount(cart.lines.first())).toHaveValue('2');
    await expect(cart.lines.first()).toContainText(first);
    await expect(cart.lines.last()).toContainText(second);
});

test('1.3 quick presses show at once and go out as one change', async ({
    menu,
    page,
}) => {
    const cart = new CartPage(page);
    const dish = await menu.dish();
    await cart.addDish(dish);
    await cart.open();
    const line = cart.line(dish.name);
    const costs = amountText(6 * (dish.priceCents ?? 0));
    const more = cart.more(line);
    await more.click();
    await cart.holds(2);
    const changes = cart.countChanges();
    await more.evaluate((button: HTMLButtonElement) => {
        for (let press = 0; press < 4; press += 1) {
            button.click();
        }
    });
    await expect(cart.amount(line)).toHaveValue('6');
    await cart.holds(6);
    expect(changes()).toBe(1);
    await expect(line).toContainText(costs);
    await expect(cart.overview()).toContainText(costs);
});

test('1.5 changed choices stay in place and become equal', async ({
    menu,
    page,
}) => {
    const cart = new CartPage(page);
    const steps = new OrderSteps(page);
    const { dish, group, labels } = await menu.dishWithChoice();
    const [first, second, third] = labels;
    await cart.addDish(dish, { group, label: first });
    await cart.addDish(await menu.dish());
    await cart.addDish(dish, { group, label: second });
    await cart.open();
    const change = (line = cart.lines.first()) =>
        line.getByRole('button', { name: `Wijzigen: ${dish.name}` });

    await change().click();
    await steps.isReady();
    await expect(steps.choice(group, first)).toBeChecked();
    await steps.choice(group, third).check();
    await expect(steps.submit).toContainText('Opslaan');
    await steps.submit.click();
    await steps.isGone();
    await expect(cart.lines.first()).toContainText(third);
    await expect(cart.lines).toHaveCount(3);

    await change(cart.lines.last()).click();
    await steps.isReady();
    await steps.choice(group, third).check();
    await steps.submit.click();
    await steps.isGone();
    await expect(cart.lines).toHaveCount(2);
    await cart.holds(3);
});

test('1.7 a package changes and goes as a whole', async ({ menu, page }) => {
    const cart = new CartPage(page);
    const found = await menu.package();
    const { items, name, priceCents } = found;
    const cents = priceCents ?? 0;
    const [item = { dishId: '', pieces: 0 }] = items;
    const dish = await menu.dishOf(item);
    await cart.addPackage(found);
    await cart.open();
    const line = cart.line(name);
    await expect(line).toContainText(amountText(cents));
    await expect(line).toContainText('Je bespaart');
    await expect(line.getByRole('spinbutton')).toHaveCount(1);
    await cart.more(line).click();
    await expect(line).toContainText(amountText(2 * cents));
    await expect(line).toContainText(`Aantal: ${2 * item.pieces} ${dish.name}`);
    await line
        .getByRole('button', { name: `Verwijder pakket ${name}` })
        .click();
    await cart.holds(0);
    await expect(cart.title).toHaveText('Je winkelmandje is leeg');
});

test('1.9 the checkout waits for a change that is under way', async ({
    menu,
    page,
}) => {
    const cart = new CartPage(page);
    const dish = await menu.dish();
    await cart.addDish(dish);
    await cart.open();
    await cart.slowDown(SLOW_MS);
    await cart.more(cart.line(dish.name)).click();
    await cart.checkout().click();
    await expect(page).toHaveURL(CART);
    await expect(page).toHaveURL(CHECKOUT);
    await expect(
        page.getByRole('complementary', { name: 'Jouw bestelling' }),
    ).toContainText('2 producten');
});

test('a dish is added once when its answer got lost', async ({
    menu,
    page,
}) => {
    const cart = new CartPage(page);
    const dish = await menu.dish();
    await cart.addDish(await menu.dish({ place: 1 }));
    await page.clock.install();
    await openReady(page, dishPage(dish));
    await cart.loseNextAnswer();
    const order = new OrderSteps(page).orderButton();
    await order.click();
    await expect(
        cart.message('Er ging iets mis. Probeer het opnieuw.'),
    ).toBeVisible();
    await page.clock.fastForward(REST_AFTER_PRESS_MS);
    await order.click();
    await expect(
        cart.message(`${dish.name} toegevoegd aan winkelmandje`),
    ).toBeVisible();
    await cart.holds(2);
});

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('a dish goes to the cart and says so', async ({ menu, page }) => {
        const dish = await menu.dish();
        await page.goto(dishPage(dish));
        await new OrderSteps(page).orderButton().click();
        await expect(page).toHaveURL(CART);
        await expect(
            page.getByText(`${dish.name} toegevoegd aan winkelmandje`),
        ).toBeVisible();
    });
});

test('1.9 the cart stays when that change is refused', async ({
    menu,
    page,
    settings,
}) => {
    const cart = new CartPage(page);
    const { maxPerDish } = settings.ordering;
    const dish = await menu.dish();
    const { name } = dish;
    await cart.addDish(dish);
    await cart.open();
    const line = cart.line(name);
    await cart.amount(line).fill(String(maxPerDish + 1));
    await cart.checkout().click();
    await expect(
        cart.message(`Maximaal ${maxPerDish}× ${name} per bestelling.`),
    ).toBeVisible();
    await expect(page).toHaveURL(CART);
    await expect(cart.amount(line)).toHaveValue('1');
});

test('2.1 a guest finds the cart back', async ({ context, menu, page }) => {
    const dish = await menu.dish();
    await new CartPage(page).addDish(dish);
    await page.close();
    const cart = new CartPage(await context.newPage());
    await cart.open();
    await expect(cart.line(dish.name)).toBeVisible();
});

test('2.2 and 2.3 signing in joins both carts and their coupons', async ({
    menu,
    messages,
    newVisitor,
    ownerPage,
    page,
}) => {
    test.slow();
    const maker = new AccountPage(page, messages);
    const email = await maker.makeAccount(MessageKind.SignInLinkNew);
    const dish = await menu.dish();
    const ownCoupon = await makeCoupon(ownerPage, { discount: TWO_EUROS });
    const guestCoupon = await makeCoupon(ownerPage);
    const own = new CartPage(page);
    await own.addDish(dish);
    await own.open();
    await applyCoupon(own, ownCoupon);

    const visitor = await newVisitor();
    const guest = new CartPage(visitor);
    await guest.addDish(dish);
    await guest.addDish(await menu.dish({ place: 1 }));
    await guest.open();
    await applyCoupon(guest, guestCoupon);
    const account = new AccountPage(visitor, messages);
    await account.signInByLink(email);

    await guest.open();
    await expect(guest.lines).toHaveCount(2);
    await expect(guest.amount(guest.line(dish.name))).toHaveValue('2');
    for (const code of [ownCoupon, guestCoupon]) {
        await expect(guest.overview()).toContainText(code);
    }
});

test('2.4 a dish that went off closes the checkout', async ({
    make,
    menu,
    page,
}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'All browsers share the dishes of one shop.',
    );
    const cart = new CartPage(page);
    const dish = await menu.shown(await make.dish());
    await cart.addDish(dish);
    await make.do('/admin/shop/availability', {
        id: dish.id,
        seen: 'on',
        wanted: 'off',
    });
    await cart.open();
    const line = cart.line(dish.name);
    await expect(line).toContainText('Niet op voorraad');
    await expect(
        cart.overview().getByRole('button', { name: 'Naar afrekenen' }),
    ).toBeDisabled();
    await cart.bin(line).click();
    await expect(cart.title).toHaveText('Je winkelmandje is leeg');
});

test('an unknown cart is a new empty one', async ({ context, page }) => {
    const url = secureSite();
    const end = Math.floor(Date.now() / 1000) + 86_400 * 2;
    await context.addCookies([
        {
            httpOnly: true,
            name: '__Host-mino_cart',
            secure: true,
            url,
            value: `cart_${crypto.randomUUID()}.${end}`,
        },
        { name: 'mino_cart_size', secure: true, url, value: '3.old' },
    ]);
    const cart = new CartPage(page);
    await cart.open();
    await expect(cart.title).toHaveText('Je winkelmandje is leeg');
    await cart.holds(0);
    await expect(cart.message(/ging iets mis/)).toHaveCount(0);
});

test('a press while the cart is read again counts once it is there', async ({
    context,
    menu,
    page,
}) => {
    const dish = await menu.dish();
    const own = new CartPage(page);
    await own.addDish(dish);
    const other = new CartPage(await context.newPage());
    await other.open();
    const { promise, resolve } = Promise.withResolvers<undefined>();
    await other.page.route('**/api/cart', async (route) => {
        await promise;
        await route.fallback();
    });
    await own.addDish(dish);
    await other.page.evaluate(() => {
        window.dispatchEvent(new Event('focus'));
    });
    await expect(
        other.page.locator('[data-holds-presses]').first(),
    ).toBeVisible();
    await other
        .line(dish.name)
        .getByRole('button', { name: 'Verhogen' })
        .click();
    resolve(undefined);
    await expect(other.amount(other.line(dish.name))).toHaveValue('3');
    await other.holds(3);
});

test('a visitor without scripts reads the cart', async ({
    browser,
    context,
    menu,
    page,
}) => {
    const dish = await menu.dish();
    await new CartPage(page).addDish(dish);
    const still = await browser.newContext({
        baseURL: readSetting('SITE_ADDRESS'),
        ignoreHTTPSErrors: true,
        javaScriptEnabled: false,
        reducedMotion: 'reduce',
        storageState: await context.storageState(),
    });
    const cart = new CartPage(await still.newPage());
    await cart.open();
    await expect(cart.line(dish.name)).toContainText('Aantal: 1');
    await expect(cart.bin(cart.lines.first())).toBeHidden();
    await cart.checkout().click();
    await expect(cart.page).toHaveURL(CHECKOUT);
    await still.close();
});
