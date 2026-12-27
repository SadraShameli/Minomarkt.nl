import { randomUUID } from 'node:crypto';

import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import type { Page } from '@playwright/test';

import { AccountPage } from '../account/account-page.ts';
import { readSetting } from '../fixtures/settings.ts';
import { expect, test } from '../fixtures/shop.ts';
import { OrderSteps } from '../menu/order-steps.ts';
import {
    dishOf,
    dishPage,
    ONE_PROJECT,
    packageOf,
    shopIdOf,
} from '../menu/shop-data.ts';
import { CART, CartPage, CHECKOUT, type DishKey } from './cart-page.ts';

const SLOW_MS = 1500;
const MINT = { group: 'Saus', label: 'Muntsaus' };
const PEPPER = { group: 'Saus', label: 'Pepersaus' };
const COUPON = 'PROEF5';
const OTHER_COUPON = 'PROEFSTUK';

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

async function setDish(
    owner: Page,
    key: DishKey,
    wanted: 'off' | 'on',
): Promise<void> {
    const saved = await owner.request.post(
        new URL(
            '/admin/shop/availability',
            readSetting('DASHBOARD_ADDRESS'),
        ).href,
        {
            data: {
                id: await shopIdOf(owner, dishOf(key)),
                seen: wanted === 'on' ? 'off' : 'on',
                wanted,
            },
        },
    );
    expect(saved.ok()).toBe(true);
}

test('1.1 a message and the number in the header follow a new dish', async ({
    page,
}) => {
    const cart = new CartPage(page);
    const { name } = dishOf('calzone-vuurtoren');
    await cart.addDish('calzone-vuurtoren');
    const message = cart.message(`${name} toegevoegd aan winkelmandje`);
    await expect(message).toBeVisible();
    await expect(page.locator('header a[href="/cart/"]')).toContainText(
        '1 product',
    );
    await message.getByRole('link', { name: 'Winkelmandje bekijken' }).click();
    await expect(page).toHaveURL(CART);
    await expect(cart.dish('calzone-vuurtoren')).toBeVisible();
});

test('1.2 equal dishes become one line, other choices their own', async ({
    page,
}) => {
    const cart = new CartPage(page);
    await cart.addDish('rol-noorderwind', MINT);
    await cart.addDish('rol-noorderwind', MINT);
    await cart.addDish('rol-noorderwind', PEPPER);
    await cart.open();
    await expect(cart.lines).toHaveCount(2);
    await expect(cart.amount(cart.lines.first())).toHaveValue('2');
    await expect(cart.lines.first()).toContainText('Muntsaus');
    await expect(cart.lines.last()).toContainText('Pepersaus');
});

test('1.3 quick presses show at once and go out as one change', async ({
    page,
}) => {
    const cart = new CartPage(page);
    await cart.addDish('calzone-vuurtoren');
    await cart.open();
    const line = cart.dish('calzone-vuurtoren');
    const changes = cart.countChanges();
    const more = cart.more(line);
    await more.evaluate((button: HTMLButtonElement) => {
        for (let press = 0; press < 4; press += 1) {
            button.click();
        }
    });
    await expect(cart.amount(line)).toHaveValue('5');
    await cart.holds(5);
    expect(changes()).toBe(1);
    await expect(line).toContainText('52,45');
    await expect(cart.overview()).toContainText('52,45');
});

test('1.5 changed choices stay in place and become equal', async ({
    page,
}) => {
    const cart = new CartPage(page);
    const steps = new OrderSteps(page);
    const { name } = dishOf('rol-noorderwind');
    await cart.addDish('rol-noorderwind', MINT);
    await cart.addDish('calzone-vuurtoren');
    await cart.addDish('rol-noorderwind', PEPPER);
    await cart.open();
    const change = (line = cart.lines.first()) =>
        line.getByRole('button', { name: `Wijzigen: ${name}` });

    await change().click();
    await steps.isReady();
    await expect(steps.choice('Saus', 'Muntsaus')).toBeChecked();
    await steps.choice('Saus', 'Zonder saus').check();
    await expect(steps.submit).toContainText('Opslaan');
    await steps.submit.click();
    await steps.isGone();
    await expect(cart.lines.first()).toContainText('Zonder saus');
    await expect(cart.lines).toHaveCount(3);

    await change(cart.lines.last()).click();
    await steps.isReady();
    await steps.choice('Saus', 'Zonder saus').check();
    await steps.submit.click();
    await steps.isGone();
    await expect(cart.lines).toHaveCount(2);
    await cart.holds(3);
});

test('1.7 a package changes and goes as a whole', async ({ page }) => {
    const cart = new CartPage(page);
    const { name } = packageOf('duo');
    await cart.addPackage('duo');
    await cart.open();
    const line = cart.package('duo');
    await expect(line).toContainText('19,88');
    await expect(line).toContainText('Je bespaart');
    await expect(line.getByRole('spinbutton')).toHaveCount(1);
    await cart.more(line).click();
    await expect(line).toContainText('39,76');
    await expect(line).toContainText(
        `Aantal: 4 ${dishOf('burger-tractor').name}`,
    );
    await line
        .getByRole('button', { name: `Verwijder pakket ${name}` })
        .click();
    await cart.holds(0);
    await expect(cart.title).toHaveText('Je winkelmandje is leeg');
});

test('1.9 the checkout waits for a change that is under way', async ({
    page,
}) => {
    const cart = new CartPage(page);
    await cart.addDish('calzone-vuurtoren');
    await cart.open();
    await cart.slowDown(SLOW_MS);
    await cart.more(cart.dish('calzone-vuurtoren')).click();
    await cart.checkout().click();
    await expect(page).toHaveURL(CART);
    await expect(page).toHaveURL(CHECKOUT);
    await expect(
        page.getByRole('complementary', { name: 'Jouw bestelling' }),
    ).toContainText('2 producten');
});

test('a dish is added once when its answer got lost', async ({ page }) => {
    const cart = new CartPage(page);
    await cart.addDish('taart-honingraat');
    await page.goto(dishPage('calzone-vuurtoren'));
    await cart.loseNextAnswer();
    const order = new OrderSteps(page).orderButton();
    await order.click();
    await expect(
        cart.message('Er ging iets mis. Probeer het opnieuw.'),
    ).toBeVisible();
    await order.click();
    await expect(
        cart.message(
            `${dishOf('calzone-vuurtoren').name} toegevoegd aan winkelmandje`,
        ),
    ).toBeVisible();
    await cart.holds(2);
});

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('a dish goes to the cart and says so', async ({ page }) => {
        await page.goto(dishPage('calzone-vuurtoren'));
        await new OrderSteps(page).orderButton().click();
        await expect(page).toHaveURL(CART);
        await expect(
            page.getByText(
                `${dishOf('calzone-vuurtoren').name} toegevoegd aan winkelmandje`,
            ),
        ).toBeVisible();
    });
});

test('1.9 the cart stays when that change is refused', async ({ page }) => {
    const cart = new CartPage(page);
    const { name } = dishOf('calzone-vuurtoren');
    await cart.addDish('calzone-vuurtoren');
    await cart.open();
    const line = cart.dish('calzone-vuurtoren');
    await cart.amount(line).fill('21');
    await cart.checkout().click();
    await expect(
        cart.message(`Maximaal 20× ${name} per bestelling.`),
    ).toBeVisible();
    await expect(page).toHaveURL(CART);
    await expect(cart.amount(line)).toHaveValue('1');
});

test('2.1 a guest finds the cart back', async ({ context, page }) => {
    await new CartPage(page).addDish('calzone-vuurtoren');
    await page.close();
    const cart = new CartPage(await context.newPage());
    await cart.open();
    await expect(cart.dish('calzone-vuurtoren')).toBeVisible();
});

test('2.2 and 2.3 signing in joins both carts and their coupons', async ({
    messages,
    newVisitor,
    page,
}) => {
    test.slow();
    const maker = new AccountPage(page, messages);
    const email = await maker.makeAccount(MessageKind.SignInLinkNew);
    const own = new CartPage(page);
    await own.addDish('calzone-vuurtoren');
    await own.open();
    await applyCoupon(own, OTHER_COUPON);

    const visitor = await newVisitor();
    const guest = new CartPage(visitor);
    await guest.addDish('calzone-vuurtoren');
    await guest.addDish('taart-honingraat');
    await guest.open();
    await applyCoupon(guest, COUPON);
    const account = new AccountPage(visitor, messages);
    await account.askLink(email);
    await account.open(
        await account.linkInMail(MessageKind.SignInLink, email),
    );
    await account.button('Inloggen').click();
    await account.expectSignedIn();

    await guest.open();
    await expect(guest.lines).toHaveCount(2);
    await expect(guest.amount(guest.dish('calzone-vuurtoren'))).toHaveValue(
        '2',
    );
    for (const code of [COUPON, OTHER_COUPON]) {
        await expect(guest.overview()).toContainText(code);
    }
});

test('2.4 a dish that went off closes the checkout', async ({
    ownerPage,
    page,
}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'All browsers share the dishes of one shop.',
    );
    const cart = new CartPage(page);
    await cart.addDish('yoghurtdrank-sneeuw');
    await setDish(ownerPage, 'yoghurtdrank-sneeuw', 'off');
    try {
        await cart.open();
        const line = cart.dish('yoghurtdrank-sneeuw');
        await expect(line).toContainText('Niet op voorraad');
        await expect(
            cart.overview().getByRole('button', { name: 'Naar afrekenen' }),
        ).toBeDisabled();
        await cart.bin(line).click();
        await expect(cart.title).toHaveText('Je winkelmandje is leeg');
    } finally {
        await setDish(ownerPage, 'yoghurtdrank-sneeuw', 'on');
    }
});

test('an unknown cart is a new empty one', async ({ context, page }) => {
    const url = readSetting('SITE_ADDRESS');
    const end = Math.floor(Date.now() / 1000) + 86_400 * 2;
    await context.addCookies([
        {
            httpOnly: true,
            name: '__Host-mino_cart',
            secure: true,
            url,
            value: `cart_${randomUUID()}.${end}`,
        },
        { name: 'mino_cart_count', secure: true, url, value: '3.old' },
    ]);
    const cart = new CartPage(page);
    await cart.open();
    await expect(cart.title).toHaveText('Je winkelmandje is leeg');
    await cart.holds(0);
    await expect(cart.message(/ging iets mis/)).toHaveCount(0);
});

test('a visitor without scripts reads the cart', async ({
    browser,
    context,
    page,
}) => {
    await new CartPage(page).addDish('calzone-vuurtoren');
    const still = await browser.newContext({
        baseURL: readSetting('SITE_ADDRESS'),
        ignoreHTTPSErrors: true,
        javaScriptEnabled: false,
        storageState: await context.storageState(),
    });
    const cart = new CartPage(await still.newPage());
    await cart.open();
    await expect(cart.dish('calzone-vuurtoren')).toContainText('Aantal: 1');
    await expect(cart.bin(cart.lines.first())).toBeHidden();
    await cart.checkout().click();
    await expect(cart.page).toHaveURL(CHECKOUT);
    await still.close();
});
