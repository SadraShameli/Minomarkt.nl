import { MessageKind } from '@minomarkt/shared/values/message-kinds';

import { expect, test } from '../fixtures/shop.ts';
import { AccountPage, inventPassword } from './account-page.ts';

const DETAILS = '/account/bewerken/';
const ENDED = 'Je was intussen uitgelogd.';

test('a session that ended elsewhere closes the private pages', async ({
    messages,
    newVisitor,
    page,
}) => {
    const account = new AccountPage(page, messages);
    const elsewhere = new AccountPage(await newVisitor(), messages);
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    const main = page.getByRole('main');
    await account.open(DETAILS);
    await expect(account.email).toHaveValue(email);
    await main.getByRole('link', { name: 'Voorkeuren' }).first().click();
    await expect(page).toHaveURL(/\/account\/voorkeuren\/$/);

    await elsewhere.choosePassword(
        MessageKind.PasswordReset,
        email,
        inventPassword(),
    );
    await page.goBack();
    await expect(main.getByText(ENDED)).toBeVisible();
    await expect(page.getByText(email)).toHaveCount(0);
    await expect(account.button('Ga verder')).toBeVisible();
});

test('what was typed stays until the customer chooses', async ({
    messages,
    newVisitor,
    page,
}) => {
    const account = new AccountPage(page, messages);
    const elsewhere = new AccountPage(await newVisitor(), messages);
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    await account.open(DETAILS);
    const firstName = page.getByRole('main').getByLabel('Voornaam').first();
    await firstName.fill('Noor');

    await elsewhere.choosePassword(
        MessageKind.PasswordReset,
        email,
        inventPassword(),
    );
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(page.getByText(ENDED)).toBeVisible();
    await expect(firstName).toHaveValue('Noor');
    await page.getByRole('button', { name: 'Pagina vernieuwen' }).click();
    await page.getByRole('button', { name: 'Toch vernieuwen' }).click();
    await expect(account.button('Ga verder')).toBeVisible();
});
