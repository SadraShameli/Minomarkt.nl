import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { WayToPay } from '@minomarkt/shared/values/order';
import { FlowTag } from '@minomarkt/tests/flows';
import type { Locator, Page } from '@playwright/test';

import { OrderSteps } from '../menu/order-steps.ts';
import { dishPage, packageOf } from '../menu/shop-data.ts';
import { type AccountPage, inventEmail } from './account-page.ts';
import {
    addEarlierOrders,
    BURGER,
    CALZONE,
    type CustomerOrders,
    expect,
    FLATBREAD,
    inMain,
    orderPage,
    type OrderWish,
    type OwnOrder,
    pickupDayInWords,
    test,
} from './customer-orders.ts';
import { forgetDishOfOrder, forgetPackageOfOrder } from './customer-rows.ts';
import { heldByUnitTests } from './unit-tests.ts';

const LIST = '/account/bestellingen/';
const CART = /\/cart\/$/;
const NOT_FOUND = 'Bestelling niet gevonden';
const UNKNOWN_NUMBER = '999999999';
const ADDED_ONE = '1 product opnieuw toegevoegd.';
const AGAIN = /^Opnieuw/;

heldByUnitTests([
    {
        file: 'apps/web/tests/features/account/dates.test.ts',
        scenario: '4.1 the word for an order of today',
        title: 'names today and spells out another day',
    },
    {
        file: 'apps/medusa/tests/workflows/account/order-again.test.ts',
        scenario: '4.5 the price of today',
        title: 'puts the dishes next to what is there, at the price of today',
    },
    {
        file: 'apps/medusa/tests/workflows/account/order-again.test.ts',
        scenario: '4.6 a package with a dish that is off',
        title: 'has a dish that is off',
    },
]);

async function ordersOfNewCustomer(
    account: AccountPage,
    page: Page,
    orders: CustomerOrders,
    wishes: readonly OrderWish[],
): Promise<readonly OwnOrder[]> {
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    const placed: OwnOrder[] = [];
    for (const wish of wishes) {
        placed.push(await orders.place(email, wish));
    }
    await addEarlierOrders(page, wishes.length);
    return placed;
}

function theOnly(orders: readonly OwnOrder[]): OwnOrder {
    const [order] = orders;
    if (order === undefined) {
        throw new Error('No order was placed.');
    }
    return order;
}

function searchField(page: Page): Locator {
    return page.getByRole('searchbox', { name: 'Zoek op gerecht of nummer' });
}

function cardOf(page: Page, { number }: OwnOrder): Locator {
    return page
        .getByRole('main')
        .getByRole('listitem')
        .filter({
            has: page.locator(`h2 a[href="${orderPage({ number })}"]`),
        });
}

function linkOf({ address }: OwnOrder, isOld: boolean): string {
    const { pathname, searchParams } = new URL(address, 'http://localhost');
    const key = searchParams.get('key') ?? '';
    const number = pathname.split('/').filter(Boolean).at(-1) ?? '';
    return isOld
        ? `/wp-admin/admin-post.php?${new URLSearchParams({ action: 'mino_reorder', key, order_id: number })}`
        : `/account/opnieuw/?${new URLSearchParams({ key, order: number })}`;
}

async function expectInCart(page: Page, text: string): Promise<void> {
    await expect(page).toHaveURL(CART);
    await expect(page.getByText(text).first()).toBeVisible();
}

test('4.1 the overview starts with the next pickup and its state', async ({
    account,
    orders,
    page,
}) => {
    const order = theOnly(
        await ordersOfNewCustomer(account, page, orders, [
            { chooseTime: ([first]) => first },
        ]),
    );
    await page.goto('/account/');
    const card = page.getByRole('main').getByRole('article').first();
    const title = card.getByRole('heading');
    await expect(title).toContainText(pickupDayInWords(order.pickup.day));
    await expect(title).toContainText(order.pickup.start);
    await expect(card).toContainText('Ontvangen');
    await expect(card).toContainText(`#${order.number}`);
    await card.getByRole('link', { name: 'Volg bestelling' }).click();
    await expect(page).toHaveURL(orderPage(order));
});

test('4.2 an order that can still be paid offers it everywhere', async ({
    account,
    orders,
    page,
}) => {
    const order = theOnly(
        await ordersOfNewCustomer(account, page, orders, [
            { way: WayToPay.Online },
        ]),
    );
    for (const address of ['/account/', LIST, orderPage(order)]) {
        await page.goto(address);
        await expect(inMain(page, /^Nu betalen/)).toBeVisible();
    }
});

test('4.3 the search shows own orders and its address can be kept', async ({
    account,
    orders,
    page,
}) => {
    const [calzone, burger] = await ordersOfNewCustomer(account, page, orders, [
        { dishAddresses: [CALZONE.address] },
        { dishAddresses: [BURGER.address] },
    ]);
    const stranger = await orders.place(inventEmail());
    if (calzone === undefined || burger === undefined) {
        throw new Error('Two orders were placed.');
    }
    await page.goto(LIST);
    await searchField(page).fill('vuurtor');
    await searchField(page).press('Enter');
    await expect(page).toHaveURL(/\?zoek=vuurtor$/);
    await expect(cardOf(page, calzone)).toBeVisible();
    await expect(cardOf(page, burger)).toHaveCount(0);
    await page.reload();
    await expect(searchField(page)).toHaveValue('vuurtor');
    await expect(cardOf(page, calzone)).toBeVisible();
    await expect(cardOf(page, burger)).toHaveCount(0);

    await searchField(page).fill(burger.number);
    await searchField(page).press('Enter');
    await expect(cardOf(page, burger)).toBeVisible();
    await expect(cardOf(page, calzone)).toHaveCount(0);

    await searchField(page).fill(stranger.number);
    await searchField(page).press('Enter');
    await expect(
        page.getByRole('heading', { name: 'Geen bestellingen gevonden' }),
    ).toBeVisible();
});

test("4.4 somebody else's order looks the same as none", async ({
    account,
    orders,
    page,
}) => {
    await account.makeAccount(MessageKind.SignInLinkNew);
    const stranger = await orders.place(inventEmail());
    const seen: string[] = [];
    for (const number of [stranger.number, UNKNOWN_NUMBER]) {
        await page.goto(orderPage({ number }));
        const main = page.getByRole('main');
        await expect(
            main.getByRole('heading', { level: 1, name: NOT_FOUND }),
        ).toBeVisible();
        await expect(main).not.toContainText(number);
        seen.push(await main.innerText());
    }
    expect(seen[0]).toBe(seen[1]);
});

test(
    '4.5 ordering again adds to the cart and names what is missing',
    { tag: FlowTag.Account },
    async ({ account, orders, page }) => {
        const order = theOnly(
            await ordersOfNewCustomer(account, page, orders, [
                { dishAddresses: [CALZONE.address, BURGER.address] },
            ]),
        );
        await orders.pickUp(order);
        await forgetDishOfOrder(order.orderId, BURGER.address);
        const steps = new OrderSteps(page);
        await page.goto(dishPage(FLATBREAD.key));
        await steps.orderButton().click();
        await steps.cartHolds(1);

        await page.goto(LIST);
        await cardOf(page, order).getByRole('button', { name: AGAIN }).click();
        await expectInCart(page, ADDED_ONE);
        await expect(
            page
                .getByText(
                    `Sommige producten zijn niet beschikbaar en zijn overgeslagen: ${BURGER.name}`,
                )
                .first(),
        ).toBeVisible();
        await steps.cartHolds(2);
        for (const { name } of [CALZONE, FLATBREAD]) {
            await expect(
                page.getByRole('main').getByText(name).first(),
            ).toBeVisible();
        }
    },
);

test('4.6 a package that is gone comes in as separate dishes', async ({
    account,
    orders,
    page,
}) => {
    const { address, items, name } = packageOf('duo');
    const order = theOnly(
        await ordersOfNewCustomer(account, page, orders, [
            { packageAddress: address },
        ]),
    );
    await orders.pickUp(order);
    await forgetPackageOfOrder(order.orderId);
    await page.goto(LIST);
    await cardOf(page, order).getByRole('button', { name: AGAIN }).click();
    await expectInCart(
        page,
        `${name} kan niet als pakket worden toegevoegd. Dit pakket is niet meer beschikbaar. De producten uit ${name} staan los in je winkelmandje, zonder pakketkorting.`,
    );
    await expect(
        page.getByRole('link', { name: 'Bekijk alle pakketten' }).first(),
    ).toBeVisible();
    await new OrderSteps(page).cartHolds(
        items.reduce((sum, { amount }) => sum + amount, 0),
    );
});

for (const [shop, isOld] of [
    ['old', true],
    ['new', false],
] as const) {
    test(`4.7 a guest orders again with a link of the ${shop} shop`, async ({
        orders,
        page,
    }) => {
        test.slow();
        const order = await orders.place(inventEmail());
        await orders.pickUp(order);
        await page.goto(linkOf(order, isOld));
        await expectInCart(page, ADDED_ONE);
        await new OrderSteps(page).cartHolds(1);
    });
}

test('4.7 going back after a link does not order again', async ({
    orders,
    page,
}) => {
    test.slow();
    const order = await orders.place(inventEmail());
    await orders.pickUp(order);
    await page.goto('/menu/');
    await page.goto(linkOf(order, false));
    await expectInCart(page, ADDED_ONE);
    await page.goBack();
    await expect(page).toHaveURL(/\/menu\/$/);
    await new OrderSteps(page).cartHolds(1);
});

test('4.7 a link with a wrong key adds nothing', async ({ orders, page }) => {
    const { number } = await orders.place(inventEmail());
    await page.goto(
        `/account/opnieuw/?${new URLSearchParams({ key: 'verzonnen', order: number })}`,
    );
    await expectInCart(page, 'Bestelling kon niet opnieuw worden geplaatst.');
    await new OrderSteps(page).cartHolds(0);
});

test('4.8 two quick presses add the dishes once', async ({
    account,
    context,
    orders,
    page,
}) => {
    const order = theOnly(
        await ordersOfNewCustomer(account, page, orders, [{}]),
    );
    await orders.pickUp(order);
    const tabs = [page, await context.newPage()];
    const buttons = await Promise.all(
        tabs.map(async (tab) => {
            await tab.goto(LIST);
            return cardOf(tab, order).getByRole('button', { name: AGAIN });
        }),
    );
    await Promise.all(buttons.map((button) => button.dblclick()));
    for (const tab of tabs) {
        await expect(tab).toHaveURL(CART);
    }
    await new OrderSteps(page).cartHolds(1);
});

test('the old addresses of the account go to the new ones', async ({
    account,
    orders,
    page,
}) => {
    const { number } = theOnly(
        await ordersOfNewCustomer(account, page, orders, [{}]),
    );
    const moved = {
        '/.well-known/change-password': '/account/bewerken/',
        '/account/edit-account/': '/account/bewerken/',
        '/account/edit-address/': '/account/adres/',
        '/account/edit-address/facturatie/': '/account/adres/',
        '/account/lost-password/': '/account/wachtwoord-vergeten/',
        '/account/orders/': LIST,
        [`/account/view-order/${number}/`]: orderPage({ number }),
    };
    for (const [before, after] of Object.entries(moved)) {
        await page.goto(before);
        await expect(page).toHaveURL(after);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    }

    await page.goto('/account/bestaat-niet/');
    await expect(
        page.getByText('Deze pagina bestaat niet. Hier is je overzicht.'),
    ).toBeVisible();

    await page.goto('/account/customer-logout/');
    await expect(
        page.getByRole('heading', { name: 'Wil je uitloggen?' }),
    ).toBeVisible();
    await account.expectSignedIn();
    await account.signOut();
    await account.expectSignedOut();
});

test('the link to an order asks a visitor to sign in first', async ({
    orders,
    page,
}) => {
    const { number } = await orders.place(inventEmail());
    await page.goto(`/account/view-order/${number}/`);
    await expect(page).toHaveURL(orderPage({ number }));
    await expect(inMain(page, 'Ga verder')).toBeVisible();
    await expect(page.getByRole('main')).not.toContainText(CALZONE.name);
});

test('the list of orders works with the keyboard only', async ({
    account,
    orders,
    page,
}) => {
    const [open, ended] = await ordersOfNewCustomer(account, page, orders, [
        { dishAddresses: [BURGER.address] },
        { dishAddresses: [CALZONE.address] },
    ]);
    if (open === undefined || ended === undefined) {
        throw new Error('Two orders were placed.');
    }
    await orders.pickUp(ended);
    await page.goto(LIST);
    const kinds = page.getByRole('group', { name: 'Soort' });

    await kinds.getByRole('link', { name: 'Opgehaald', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\?soort=opgehaald$/);
    await expect(cardOf(page, open)).toHaveCount(0);
    await expect(cardOf(page, ended)).toBeVisible();
    await expect(
        kinds.getByRole('link', { name: 'Geannuleerd', exact: true }),
    ).toHaveAttribute('aria-disabled', 'true');

    await kinds.getByRole('link', { name: 'Alles', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(cardOf(page, open)).toBeVisible();

    await searchField(page).focus();
    await page.keyboard.type('moestuin');
    await page.keyboard.press('Enter');
    await expect(cardOf(page, ended)).toHaveCount(0);
    await expect(searchField(page)).toBeFocused();

    await cardOf(page, open).locator('h2 a').focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(orderPage(open));
});
