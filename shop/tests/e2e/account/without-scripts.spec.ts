import { MessageKind } from '@minomarkt/shared/values/message-kinds';

import { inventEmail, inventPassword, said } from './account-page.ts';
import {
    addEarlierOrders,
    BURGER,
    CALZONE,
    expect,
    test,
} from './customer-orders.ts';
import { forgetDishOfOrder } from './customer-rows.ts';

const ADDED_ONE = '1 product opnieuw toegevoegd.';
const LIST = '/account/bestellingen/';

test.use({ javaScriptEnabled: false });

test('an earlier order goes into the cart with its messages', async ({
    account,
    orders,
    page,
}) => {
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    const order = await orders.place(email, {
        dishAddresses: [CALZONE.address, BURGER.address],
    });
    await addEarlierOrders(page);
    await orders.pickUp(order);
    await forgetDishOfOrder(order.orderId, BURGER.address);
    await page.goto(LIST);
    await page
        .getByRole('main')
        .getByRole('button', { name: /^Opnieuw/ })
        .first()
        .click();
    await expect(page).toHaveURL(/\/cart\/$/);
    await expect(page.getByText(ADDED_ONE)).toBeVisible();
    await expect(
        page.getByText(
            `Sommige producten zijn niet beschikbaar en zijn overgeslagen: ${BURGER.name}`,
        ),
    ).toBeVisible();
    await expect(
        page.getByRole('main').getByText(CALZONE.name).first(),
    ).toBeVisible();
});

test('a guest orders again from a mail', async ({ orders, page }) => {
    const order = await orders.place(inventEmail());
    await orders.pickUp(order);
    const { searchParams } = new URL(order.address, 'http://localhost');
    await page.goto(
        `/account/opnieuw/?${new URLSearchParams({
            key: searchParams.get('key') ?? '',
            order: order.number,
        })}`,
    );
    await page.getByRole('button', { name: 'Opnieuw bestellen' }).click();
    await expect(page).toHaveURL(/\/cart\/$/);
    await expect(page.getByText(ADDED_ONE)).toBeVisible();
});

test('a password is chosen, changed and used to sign in', async ({
    account,
    page,
}) => {
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    const [first, second] = [inventPassword(), inventPassword()];
    await account.choosePassword(MessageKind.PasswordReset, email, first);
    await account.open('/account/bewerken/');
    await account.passwordField('Huidig wachtwoord').last().fill(first);
    await account.typeNewPassword(second);
    await account.signOut();
    await account.typePassword(email, 'verzonnen fout');
    await account.button('Inloggen').click();
    await expect(
        page.getByText(said('Dit e-mailadres of wachtwoord klopt niet.')),
    ).toBeVisible();
    await expect(account.email).toHaveValue(email);
    await account.passwordField().fill(second);
    await account.button('Inloggen').click();
    await account.expectSignedIn();
});

test('details and preferences are saved', async ({ account, page }) => {
    await account.makeAccount(MessageKind.SignInLinkNew);
    await account.open('/account/bewerken/');
    await page.getByLabel('Voornaam').first().fill('Noor');
    await page.getByLabel('Achternaam').first().fill('');
    await page.getByLabel('Weergavenaam').fill('Noor');
    await account.button('Wijzigingen opslaan').click();
    await expect(
        page.getByText('Achternaam is een verplicht veld.'),
    ).toBeVisible();
    await expect(page.getByLabel('Voornaam').first()).toHaveValue('Noor');
    await page.getByLabel('Achternaam').first().fill('Verzonnen');
    await account.button('Wijzigingen opslaan').click();
    await expect(page.getByText('Je gegevens zijn opgeslagen.')).toBeVisible();
    await expect(page.getByLabel('Achternaam').first()).toHaveValue(
        'Verzonnen',
    );

    await account.open('/account/voorkeuren/');
    const reminder = page.getByRole('checkbox', { name: 'Afhaalherinnering' });
    const isOn = await reminder.isChecked();
    await reminder.setChecked(!isOn);
    await account.button('Voorkeuren opslaan').click();
    await expect(page.getByText('Voorkeuren opgeslagen.')).toBeVisible();
    await expect(reminder).toBeChecked({ checked: !isOn });
});

test('removing the account is asked first and confirmed by mail', async ({
    account,
    page,
}) => {
    await account.makeAccount(MessageKind.SignInLinkNew);
    await account.open('/account/bewerken/');
    const warning = page.getByText('Dit kun je niet ongedaan maken.');
    await expect(warning).toBeHidden();
    await page.locator('summary', { hasText: 'Account verwijderen' }).click();
    await expect(warning).toBeVisible();
    await account.button('Account verwijderen').click();
    await expect(
        page.getByText(
            said('Pas als je daarop klikt, verwijderen we je account.'),
        ),
    ).toBeVisible();
});
