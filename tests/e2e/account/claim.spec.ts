import { MessageKind } from '@minomarkt/shared/values/message-kinds';

import { AccountPage, said } from './account-page.ts';
import {
    addEarlierOrders,
    countOrders,
    expect,
    inMain,
    orderPage,
    test,
} from './customer-orders.ts';
import { unconfirmEmail } from './customer-rows.ts';

const ADD = 'Voeg toe aan mijn account';
const POINTS = '/account/loyaliteit/';

test('5.1 three guest orders come in, with their points', async ({
    account,
    orders,
    page,
}) => {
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
    await expect(main).not.toContainText(
        new RegExp(String.raw`(?<![\w-])${order.number}(?![\w-])`),
    );
    await expect(inMain(page, ADD)).toHaveCount(0);

    await account.button('Stuur de link').click();
    await expect(
        main.getByText(said('Klik op de link in de e-mail om verder te gaan.')),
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
    await Promise.all(devices.map((device) => inMain(device, ADD).click()));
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
