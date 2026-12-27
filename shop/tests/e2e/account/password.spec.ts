import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { FlowTag } from '@minomarkt/tests/flows';
import { expectAccessible } from '../fixtures/accessibility.ts';
import { expect, test } from '../fixtures/shop.ts';
import { AccountPage, inventPassword, said } from './account-page.ts';

test(
    '2.1 a forgotten password is chosen again and signs out elsewhere',
    { tag: FlowTag.Account },
    async ({ messages, newVisitor, page }) => {
        const elsewhere = new AccountPage(await newVisitor(), messages);
        const email = await elsewhere.makeAccount(MessageKind.SignInLinkNew);
        const account = new AccountPage(page, messages);
        const password = inventPassword();
        await account.choosePassword(
            MessageKind.PasswordReset,
            email,
            password,
        );
        await account.open();
        await account.expectSignedIn();
        await expectAccessible(page);
        await elsewhere.expectSignedOut();
        await elsewhere.signIn(email, password);
        await messages.waitFor({
            channel: MessageChannel.Email,
            kind: MessageKind.PasswordChanged,
            receiver: email,
        });
    },
);

test('two different passwords are not saved', async ({ messages, page }) => {
    const account = new AccountPage(page, messages);
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    await account.open('/account/wachtwoord-vergeten/');
    await account.email.fill(email);
    await account.button('Stuur de link').click();
    await account.open(
        await account.linkInMail(MessageKind.PasswordReset, email),
    );
    await account.passwordField('Nieuw wachtwoord').first().fill('kort');
    await account.button('Wachtwoord opslaan').click();
    await expect(page.getByText('Gebruik minimaal 8 tekens.')).toBeVisible();
    await account
        .passwordField('Nieuw wachtwoord')
        .first()
        .fill('verzonnen woord');
    await account
        .passwordField('Bevestig nieuw wachtwoord')
        .fill('ander woord');
    await account.button('Wachtwoord opslaan').click();
    await expect(
        page.getByText('Wachtwoorden komen niet overeen.'),
    ).toBeVisible();
});

test('a link of the old shop asks for a new one', async ({
    messages,
    page,
}) => {
    const account = new AccountPage(page, messages);
    await account.open('/account/lost-password/?key=oud&id=7&login=noor');
    await expect(page).toHaveURL(/\/account\/wachtwoord-vergeten\//);
    await expect(
        page.getByText(
            'Deze link is ongeldig of al gebruikt. Vraag een nieuwe aan.',
        ),
    ).toBeVisible();
    await expect(account.button('Stuur de link')).toBeVisible();
});

test('2.2 who has no password is mailed a link to choose one', async ({
    messages,
    page,
}) => {
    const account = new AccountPage(page, messages);
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    await account.open('/account/bewerken/');
    await expect(
        page.getByRole('heading', { name: 'Wachtwoord instellen' }),
    ).toBeVisible();
    await expect(page.getByLabel('Huidig wachtwoord')).toHaveCount(0);
    await account.button('Stuur de link').click();
    await expect(
        page.getByText(
            said(
                'We hebben je een e-mail gestuurd met een link om je wachtwoord te kiezen.',
            ),
        ),
    ).toBeVisible();
    await account.open(
        await account.linkInMail(MessageKind.PasswordReset, email),
    );
    await account.typeNewPassword(inventPassword());
});

test('2.3 a wrong current password changes nothing', async ({
    messages,
    newVisitor,
    page,
}) => {
    const account = new AccountPage(page, messages);
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    const password = inventPassword();
    await account.choosePassword(MessageKind.PasswordReset, email, password);
    await account.open('/account/bewerken/');
    const current = account.passwordField('Huidig wachtwoord').last();
    await current.fill('verkeerd woord');
    await account
        .passwordField('Nieuw wachtwoord')
        .first()
        .fill('een ander woord');
    await account
        .passwordField('Bevestig nieuw wachtwoord')
        .fill('een ander woord');
    await account.button('Wachtwoord opslaan').click();
    await expect(
        page.getByText('Dit wachtwoord klopt niet. Probeer het opnieuw.'),
    ).toBeVisible();
    await expect(current).toHaveAttribute('aria-invalid', 'true');
    const other = new AccountPage(await newVisitor(), messages);
    await other.signIn(email, password);
});
