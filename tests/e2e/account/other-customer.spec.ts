import { Locale } from '@minomarkt/shared/values/locale';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { messagesIn } from '@minomarkt/web/src/lib/i18n/messages/index';

import { CheckoutPage, Way } from '../checkout/checkout-page.ts';
import type { KeptMessages } from '../fixtures/messages.ts';
import { AccountPage, said } from './account-page.ts';
import { expect, test } from './customer-orders.ts';

const CHECKOUT = '**/afrekenen/';
const DETAILS = '/account/bewerken/';
const PREFERENCES = '/account/voorkeuren/';
const REMINDER = 'Afhaalherinnering';
const LOGGED_OUT = said(messagesIn(Locale.Dutch).signIn.sessionEnded);
const REFUSED = said(messagesIn(Locale.Dutch).problems.account.otherCustomer);

async function letSomebodyElseIn(
    { page }: AccountPage,
    messages: KeptMessages,
): Promise<{ readonly email: string; readonly other: AccountPage }> {
    const other = new AccountPage(await page.context().newPage(), messages);
    await other.open();
    await other.signOut();
    const email = await other.makeAccount(MessageKind.SignInLinkNew);
    return { email, other };
}

test.beforeEach(async ({ account }) => {
    await account.makeAccount(MessageKind.SignInLinkNew);
});

test('the page of one customer asks no copy of the account of another', async ({
    account,
    messages,
    page,
}) => {
    await account.open(DETAILS);
    const { email } = await letSomebodyElseIn(account, messages);
    await account.button('Vraag een kopie van je gegevens aan').click();
    await expect(page.getByText(REFUSED).first()).toBeVisible();
    expect(
        await messages.find({
            channel: MessageChannel.Email,
            kind: MessageKind.PrivacyConfirmCopy,
            receiver: email,
        }),
    ).toEqual([]);
});

test('names typed on the page of one customer never reach another', async ({
    account,
    messages,
    page,
}) => {
    await account.open(DETAILS);
    const main = page.getByRole('main');
    await main.getByLabel('Voornaam').first().fill('Noor');
    await main.getByLabel('Achternaam').first().fill('Voorbeeld');
    const { email, other } = await letSomebodyElseIn(account, messages);
    await account.button('Wijzigingen opslaan').click();
    await expect(page.getByText(REFUSED).first()).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expect(page.getByText(REFUSED)).toBeVisible();
    await expect(page.getByText(LOGGED_OUT)).toHaveCount(0);
    await other.open(DETAILS);
    await expect(other.email).toHaveValue(email);
    await expect(
        other.page.getByRole('main').getByLabel('Voornaam').first(),
    ).not.toHaveValue('Noor');
});

test('a preference of one customer never becomes one of another', async ({
    account,
    messages,
    page,
}) => {
    await account.open(PREFERENCES);
    await page.getByRole('switch', { name: REMINDER }).click();
    const { other } = await letSomebodyElseIn(account, messages);
    await account.button('Voorkeuren opslaan').click();
    await expect(page.getByText(REFUSED).first()).toBeVisible();
    await other.open(PREFERENCES);
    await expect(
        other.page.getByRole('switch', { name: REMINDER }),
    ).toBeChecked();
});

test('what one customer typed at the checkout is not shown to another', async ({
    account,
    menu,
    messages,
    page,
}) => {
    const checkout = new CheckoutPage(page);
    const dish = await menu.dish();
    await checkout.start(dish);
    let isAway = true;
    await page.route(CHECKOUT, (route) =>
        isAway && route.request().method() === 'POST'
            ? route.abort()
            : route.fallback(),
    );
    await checkout.firstName.fill('Noor');
    await checkout.note.fill('Zonder ui');
    await letSomebodyElseIn(account, messages);
    isAway = false;
    await checkout.start(dish);
    await checkout.choose(Way.Cash);
    await expect(checkout.firstName).not.toHaveValue('Noor');
    await expect(checkout.note).toHaveValue('');
});
