import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import type { Page } from '@playwright/test';

import { FlowTag } from '@minomarkt/tests/flows';
import { expectAccessible } from '../fixtures/accessibility.ts';
import type { KeptMessages } from '../fixtures/messages.ts';
import { expect, test } from '../fixtures/shop.ts';
import {
    AccountPage,
    inventEmail,
    inventPassword,
    said,
} from './account-page.ts';

const CHANGED = said('Je e-mailadres is gewijzigd.');

async function start(page: Page, messages: KeptMessages) {
    const account = new AccountPage(page, messages);
    const oldEmail = await account.makeAccount(MessageKind.SignInLinkNew);
    const password = inventPassword();
    await account.choosePassword(
        MessageKind.PasswordReset,
        oldEmail,
        password,
    );
    return { account, newEmail: inventEmail(), oldEmail, password };
}

async function confirm(account: AccountPage, email: string): Promise<void> {
    await account.open(
        await account.linkInMail(MessageKind.EmailChangeConfirm, email),
    );
    await expect(account.page.getByText(email).first()).toBeVisible();
    await account.button('Bevestigen').click();
}

test(
    '3.1 and 3.2 another address counts after its own mailbox confirmed it',
    { tag: FlowTag.Account },
    async ({ messages, newVisitor, page }) => {
        const { account, newEmail, oldEmail, password } = await start(
            page,
            messages,
        );
        await account.askOtherEmail(newEmail, password);
        await account.linkInMail(MessageKind.EmailChangeNotice, oldEmail);
        const before = new AccountPage(await newVisitor(), messages);
        await before.signIn(oldEmail, password);

        await confirm(account, newEmail);
        await expect(page.getByText(CHANGED)).toBeVisible();
        const after = new AccountPage(await newVisitor(), messages);
        await after.signIn(newEmail, password);
    },
);

test(
    '3.3 "this was not me" puts the old address back',
    { tag: FlowTag.Account },
    async ({ messages, newVisitor, page }) => {
        const { account, newEmail, oldEmail, password } = await start(
            page,
            messages,
        );
        await account.askOtherEmail(newEmail, password);
        const undo = await account.linkInMail(
            MessageKind.EmailChangeNotice,
            oldEmail,
        );
        await confirm(account, newEmail);
        await expect(page.getByText(CHANGED)).toBeVisible();

        const owner = new AccountPage(await newVisitor(), messages);
        await owner.open(undo);
        await owner.button('Dit was ik niet').click();
        await expect(
            owner.page.getByText(
                said(
                    'Je oude e-mailadres staat weer op je account en alle apparaten zijn uitgelogd. Kies nu een nieuw wachtwoord.',
                ),
            ),
        ).toBeVisible();
        await account.expectSignedOut();
        await expectAccessible(owner.page);
        const chosen = inventPassword();
        await owner.typeNewPassword(chosen);
        await messages.waitFor({
            channel: MessageChannel.Email,
            kind: MessageKind.EmailChanged,
            receiver: oldEmail,
        });
        const again = new AccountPage(await newVisitor(), messages);
        await again.signIn(oldEmail, chosen);
    },
);

test('3.4 only the newest request can be confirmed', async ({
    messages,
    page,
}) => {
    const { account, newEmail, password } = await start(page, messages);
    await account.askOtherEmail(newEmail, password);
    const older = await account.linkInMail(
        MessageKind.EmailChangeConfirm,
        newEmail,
    );
    await account.askOtherEmail(inventEmail(), password);
    await account.open(older);
    await expect(account.button('Bevestigen')).toHaveCount(0);
});

test('3.6 an address with an account of its own is refused', async ({
    messages,
    newVisitor,
    page,
}) => {
    const { account, newEmail, oldEmail, password } = await start(
        page,
        messages,
    );
    await account.askOtherEmail(newEmail, password);
    const other = new AccountPage(await newVisitor(), messages);
    await other.askLink(newEmail);
    await other.open(
        await other.linkInMail(MessageKind.SignInLinkNew, newEmail),
    );
    await other.button('Account aanmaken').click();
    await other.expectSignedIn();

    await confirm(account, newEmail);
    await expect(
        page.getByText(
            said(
                'Dit e-mailadres hoort al bij een ander account. Je e-mailadres is niet gewijzigd.',
            ),
        ),
    ).toBeVisible();
    const still = new AccountPage(await newVisitor(), messages);
    await still.signIn(oldEmail, password);
});
