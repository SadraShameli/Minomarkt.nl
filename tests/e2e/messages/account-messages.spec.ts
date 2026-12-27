import { LINK_MINUTES, validityText } from '@minomarkt/shared/link-validity';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';

import {
    AccountPage,
    inventEmail,
    inventPassword,
} from '../account/account-page.ts';
import type { KeptMessage, KeptMessages } from '../fixtures/messages.ts';
import { expect, test } from '../fixtures/shop.ts';

const ADDRESS = /https?:\/\/[^\s"'<>)\]]+/g;

function mailTo(
    messages: KeptMessages,
    kind: MessageKind,
    receiver: string,
): Promise<KeptMessage> {
    return messages.waitFor({
        channel: MessageChannel.Email,
        kind,
        receiver,
    });
}

function textOf({ text }: KeptMessage): string {
    return text.replaceAll(/\s+/g, ' ');
}

function expectNoPersonInLinks(
    { html, text }: KeptMessage,
    ...emails: readonly string[]
): void {
    const links = `${html ?? ''} ${text}`.match(ADDRESS) ?? [];
    expect(links.length).toBeGreaterThan(0);
    for (const email of emails) {
        const [name = ''] = email.split('@', 1);
        expect(links.filter((link) => link.includes(name))).toEqual([]);
    }
}

function expectValidity(
    mail: KeptMessage,
    kind: Exclude<LinkKind, typeof LinkKind.Newsletter>,
): void {
    expect(textOf(mail)).toContain(validityText(LINK_MINUTES[kind]));
}

test('a new and a known address each get their own link', async ({
    messages,
    page,
}) => {
    const account = new AccountPage(page, messages);
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    await account.signOut();
    await account.askLink(email);
    for (const kind of [MessageKind.SignInLinkNew, MessageKind.SignInLink]) {
        const mail = await mailTo(messages, kind, email);
        expectValidity(mail, LinkKind.SignIn);
        expectNoPersonInLinks(mail, email);
        expect(
            await messages.find({
                channel: MessageChannel.Email,
                kind,
                receiver: email,
            }),
        ).toHaveLength(1);
    }
});

test('an unknown address that asks for a password gets no mail', async ({
    messages,
    page,
}) => {
    const account = new AccountPage(page, messages);
    const unknown = inventEmail();
    const known = await account.makeAccount(MessageKind.SignInLinkNew);
    await account.signOut();
    for (const email of [unknown, known]) {
        await account.open('/account/wachtwoord-vergeten/');
        await account.email.fill(email);
        await account.button('Stuur de link').click();
        await expect(
            page.getByText('Misschien is er geen account'),
        ).toBeVisible();
    }
    await mailTo(messages, MessageKind.PasswordReset, known);
    expect(
        await messages.find({
            channel: MessageChannel.Email,
            kind: MessageKind.PasswordReset,
            receiver: unknown,
        }),
    ).toEqual([]);
});

test('a password and an address that change are told to who had them', async ({
    messages,
    page,
}) => {
    const account = new AccountPage(page, messages);
    const oldEmail = await account.makeAccount(MessageKind.SignInLinkNew);
    const password = inventPassword();
    await account.choosePassword(MessageKind.PasswordReset, oldEmail, password);
    const reset = await mailTo(messages, MessageKind.PasswordReset, oldEmail);
    expectValidity(reset, LinkKind.SetPassword);
    expectNoPersonInLinks(reset, oldEmail);
    const changed = await mailTo(
        messages,
        MessageKind.PasswordChanged,
        oldEmail,
    );
    expect(textOf(changed)).toContain('Was jij dit niet?');
    expect(textOf(changed)).not.toContain(password);

    const newEmail = inventEmail();
    await account.askOtherEmail(newEmail, password);
    const confirm = await mailTo(
        messages,
        MessageKind.EmailChangeConfirm,
        newEmail,
    );
    const notice = await mailTo(
        messages,
        MessageKind.EmailChangeNotice,
        oldEmail,
    );
    expectValidity(confirm, LinkKind.EmailChange);
    expectValidity(notice, LinkKind.EmailUndo);
    for (const mail of [confirm, notice]) {
        expectNoPersonInLinks(mail, oldEmail, newEmail);
    }
    expect(textOf(notice)).toContain('Dit was ik niet');
});
