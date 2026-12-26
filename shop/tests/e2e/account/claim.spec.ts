import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { WayToPay } from '@minomarkt/shared/values/order';
import type { Page } from '@playwright/test';

import { PaymentChoice } from '../../../infra/local/mollie/store.ts';
import type { MolliePage } from '../fixtures/mollie.ts';
import { AccountPage, inventEmail, said } from './account-page.ts';
import {
    addEarlierOrders,
    countOrders,
    type CustomerOrders,
    expect,
    inMain,
    orderPage,
    type OwnOrder,
    test,
} from './customer-orders.ts';
import {
    askForAccount,
    countAccounts,
    readAccount,
    stillAsksForAccount,
    unconfirmEmail,
} from './customer-rows.ts';
import { heldByUnitTests } from './unit-tests.ts';

const ADD = 'Voeg toe aan mijn account';
const EVENT_TIME = 90_000;
const PHONE = '0612345601';
const POINTS = '/account/loyaliteit/';

heldByUnitTests([
    {
        file: 'apps/medusa/tests/workflows/account/claim-orders.test.ts',
        scenario: '5.4 an order of another account',
        title: 'are those without an account, oldest first',
    },
]);

async function payMarkedOrder(
    page: Page,
    orders: CustomerOrders,
    mollie: MolliePage,
    email: string,
): Promise<OwnOrder> {
    const order = await orders.place(email, {
        phone: PHONE,
        way: WayToPay.Online,
    });
    await askForAccount(order.orderId);
    if (order.payAddress === null) {
        throw new Error('An order that is paid online has a pay page.');
    }
    await page.goto(order.payAddress);
    await mollie.answer(PaymentChoice.Paid);
    await expect
        .poll(() => stillAsksForAccount(order.orderId), {
            timeout: EVENT_TIME,
        })
        .toBe(false);
    return order;
}

test('5.1 three guest orders come in, with their points', async ({
    account,
    orders,
    page,
}) => {
    test.slow();
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    const placed = [
        await orders.place(email),
        await orders.place(email),
        await orders.place(email),
    ];
    const [pickedUp] = placed;
    if (pickedUp) {
        await orders.pickUp(pickedUp);
    }
    const text = await addEarlierOrders(page, placed.length);
    const [, received, pending] =
        /Je hebt (\d+) Mino Punten ontvangen\. Nog (\d+) Mino Punten worden bijgeschreven na afhalen\.$/.exec(
            text,
        ) ?? [];
    expect(Number(received)).toBeGreaterThan(0);
    expect(Number(pending)).toBe(Number(received) * (placed.length - 1));
    await expect(inMain(page, ADD)).toHaveCount(0);

    expect(await countOrders(page)).toBe(placed.length);
    await page.goto(POINTS);
    await expect(
        page.getByRole('heading', {
            level: 1,
            name: new RegExp(`^${received} punten$`),
        }),
    ).toBeVisible();
});

test('5.2 an address that is not confirmed asks for a mail first', async ({
    account,
    orders,
    page,
}) => {
    test.slow();
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    const order = await orders.place(email);
    await unconfirmEmail(email);
    await account.open();
    const main = page.getByRole('main');
    await expect(
        main.getByText(
            said(
                'Bevestig je e-mailadres om eerdere bestellingen toe te voegen.',
            ),
        ),
    ).toBeVisible();
    await expect(main.getByText(/We\s+vonden\s+eerdere/)).toHaveCount(0);
    await expect(main).not.toContainText(order.number);
    await expect(inMain(page, ADD)).toHaveCount(0);

    await account.button('Stuur de link').click();
    await expect(
        main.getByText(said('Je ontvangt binnen een minuut een e-mail')),
    ).toBeVisible();
    await account.open(
        await account.linkInMail(MessageKind.EmailConfirm, email),
    );
    await account.button('Bevestigen').click();
    await expect(
        page.getByText('1 eerdere bestelling is aan je account toegevoegd.'),
    ).toBeVisible();
    await page.goto(orderPage(order));
    await expect(main).toContainText(`#${order.number}`);
});

test('5.3 two devices at the same moment add everything once', async ({
    account,
    messages,
    newVisitor,
    orders,
    page,
}) => {
    test.slow();
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    const other = new AccountPage(await newVisitor(), messages);
    await other.signInByLink(email);
    await orders.place(email);
    await orders.place(email);
    const devices = [page, other.page];
    for (const device of devices) {
        await device.goto('/account/');
        await expect(inMain(device, ADD)).toBeVisible();
    }
    await Promise.all(
        devices.map((device) => inMain(device, ADD).click()),
    );
    for (const device of devices) {
        await expect(
            device
                .getByText(
                    /2\s+eerdere\s+bestellingen\s+zijn|staan\s+al\s+in\s+je\s+account/,
                )
                .first(),
        ).toBeVisible();
    }
    expect(await countOrders(page)).toBe(2);
    await page.goto(POINTS);
    await expect(page.getByRole('row', { name: /Onderweg/ })).toHaveCount(2);
});

test('5.5 a paid order that asks for an account gets one', async ({
    account,
    mollie,
    orders,
    page,
}) => {
    test.slow();
    const email = inventEmail();
    const order = await payMarkedOrder(page, orders, mollie, email);
    const link = await account.linkInMail(
        MessageKind.SignInLinkCheckout,
        email,
    );
    const made = await readAccount(email);
    expect(made.first_name).toBe('Anna');
    expect(made.phone?.slice(-8)).toBe(PHONE.slice(-8));

    await account.open(link);
    await account.button('Inloggen').click();
    await account.expectSignedIn();
    expect(await countOrders(page)).toBe(1);
    await page.goto(orderPage(order));
    await expect(page.getByRole('main')).toContainText(`#${order.number}`);
});

test('5.6 the same mark makes no second account and no mail', async ({
    account,
    messages,
    mollie,
    orders,
    page,
}) => {
    test.slow();
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    await payMarkedOrder(page, orders, mollie, email);
    await messages.waitFor({
        channel: MessageChannel.Email,
        kind: MessageKind.OrderConfirmed,
        receiver: email,
    });
    expect(await countAccounts(email)).toBe(1);
    expect(
        await messages.find({
            channel: MessageChannel.Email,
            kind: MessageKind.SignInLinkCheckout,
            receiver: email,
        }),
    ).toEqual([]);
    await addEarlierOrders(page);
    expect(await countOrders(page)).toBe(1);
});
