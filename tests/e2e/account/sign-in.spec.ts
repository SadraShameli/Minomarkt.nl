import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { FlowTag } from '@minomarkt/tests/flows';

import { expectAccessible } from '../fixtures/accessibility.ts';
import { expect, test } from '../fixtures/shop.ts';
import {
    AccountPage,
    inventEmail,
    inventPassword,
    LINK_PAGE,
    said,
} from './account-page.ts';

const SESSION = '__Host-mino_customer';
const MARKER = 'mino_signed_in';
const SECONDS_PER_DAY = 24 * 60 * 60;
const WRONG =
    'Dit e-mailadres of wachtwoord klopt niet. Je kunt ook inloggen met een link per e-mail of met Google.';
const TOO_MANY =
    'Te veel inlogpogingen. Probeer het over een paar minuten opnieuw.';
const TRIES = 5;
const MOST_TABS = 60;

test(
    '1.2 a link makes the account of a new address after one press',
    { tag: FlowTag.Account },
    async ({ messages, page }) => {
        const account = new AccountPage(page, messages);
        const email = inventEmail();
        await account.askLink(email);
        const link = await account.linkInMail(MessageKind.SignInLinkNew, email);
        for (let visit = 0; visit < 2; visit += 1) {
            await account.open(link);
            await expect(page).toHaveURL(LINK_PAGE);
            await expect(page.getByText(email)).toBeVisible();
        }
        await expectAccessible(page);
        await account.button('Account aanmaken').click();
        await account.expectSignedIn();
        await expectAccessible(page);
    },
);

test('1.1 a link signs in once', async ({ messages, newVisitor, page }) => {
    const account = new AccountPage(page, messages);
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    await account.signOut();
    await account.askLink(email);
    const link = await account.linkInMail(MessageKind.SignInLink, email);
    await account.open(link);
    await account.button('Inloggen').click();
    await account.expectSignedIn();

    const other = new AccountPage(await newVisitor(), messages);
    await other.open(link);
    await expect(
        other.page.getByText(
            'Deze inloglink is al gebruikt. Vraag een nieuwe aan.',
        ),
    ).toBeVisible();
    await other.expectSignedOut();
});

test('1.3 a known and an unknown address read the same', async ({
    messages,
    newVisitor,
    page,
}) => {
    const maker = new AccountPage(await newVisitor(), messages);
    const known = await maker.makeAccount(MessageKind.SignInLinkNew);
    const account = new AccountPage(page, messages);
    const texts: string[] = [];
    for (const email of [known, inventEmail()]) {
        await account.askLink(email);
        texts.push(await page.getByRole('main').innerText());
    }
    expect(texts[1]).toBe(texts[0]);
});

test('1.5 after five wrong passwords only a link still works', async ({
    messages,
    page,
}) => {
    const account = new AccountPage(page, messages);
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    const password = inventPassword();
    await account.choosePassword(MessageKind.PasswordReset, email, password);
    await account.open();
    await account.signOut();
    await account.typePassword(email, 'verkeerd woord');
    for (let turn = 0; turn < TRIES; turn += 1) {
        await account.passwordField().fill(`verkeerd woord ${turn}`);
        await account.button('Inloggen').click();
        await expect(page.getByText(WRONG)).toBeVisible();
        await expect(account.email).toHaveValue(email);
    }
    await account.passwordField().fill(password);
    await account.button('Inloggen').click();
    await expect(page.getByText(TOO_MANY)).toBeVisible();

    await account.askLink(email);
    await account.open(await account.linkInMail(MessageKind.SignInLink, email));
    await account.button('Inloggen').click();
    await account.expectSignedIn();
});

test('1.9 a return from Google that began elsewhere signs nobody in', async ({
    messages,
    page,
}) => {
    const account = new AccountPage(page, messages);
    await account.open(
        `/account/google/?code=verzonnen&state=${'ab'.repeat(32)}`,
    );
    await expect(
        page.getByText(
            'Inloggen met Google is niet gelukt. Probeer het opnieuw of kies een andere manier.',
        ),
    ).toBeVisible();
    await account.expectSignedOut();
});

test('1.10 who came from the checkout goes back to it', async ({
    messages,
    page,
}) => {
    const account = new AccountPage(page, messages);
    const email = await account.makeAccount(MessageKind.SignInLinkNew);
    const password = inventPassword();
    await account.choosePassword(MessageKind.PasswordReset, email, password);
    await account.open();
    await account.signOut();
    await account.open('/account/?mino_return=checkout');
    await account.button('Liever inloggen met een wachtwoord?').click();
    await account.email.fill(email);
    await account.passwordField().fill(password);
    await account.button('Inloggen').click();
    await expect(page).toHaveURL(/\/(?:afrekenen|winkelmandje)\//);
});

for (const stays of [true, false]) {
    test(`1.11 a session ${stays ? 'lasts 14 days' : 'ends with the browser'}`, async ({
        context,
        messages,
        page,
    }) => {
        const account = new AccountPage(page, messages);
        const email = await account.makeAccount(MessageKind.SignInLinkNew);
        const password = inventPassword();
        await account.choosePassword(
            MessageKind.PasswordReset,
            email,
            password,
        );
        await account.open();
        await account.signOut();
        await account.typePassword(email, password);
        if (stays) {
            await page
                .getByRole('checkbox', { name: 'Ingelogd blijven' })
                .check();
        }
        await account.button('Inloggen').click();
        await account.expectSignedIn();
        const cookies = await context.cookies();
        const session = cookies.find(({ name }) => name === SESSION);
        const marker = cookies.find(({ name }) => name === MARKER);
        expect(session).toMatchObject({ httpOnly: true, secure: true });
        expect(marker).toMatchObject({ httpOnly: false, value: '1' });
        expect(marker?.expires).toBe(session?.expires);
        const days =
            ((session?.expires ?? 0) - Date.now() / 1000) / SECONDS_PER_DAY;
        if (stays) {
            expect(days).toBeGreaterThan(13.9);
            expect(days).toBeLessThan(14.1);
        } else {
            expect(session?.expires).toBe(-1);
        }
    });
}

test('signing in works with the keyboard alone', async ({
    browserName,
    messages,
    page,
}) => {
    test.skip(browserName === 'webkit', 'Safari skips links with Tab');
    const account = new AccountPage(page, messages);
    const email = inventEmail();
    await account.open();
    for (let turn = 0; turn < MOST_TABS; turn += 1) {
        const isThere = await account.email.evaluate(
            (field) => field === document.activeElement,
        );
        if (isThere) {
            break;
        }
        await page.keyboard.press('Tab');
    }
    await expect(account.email).toBeFocused();
    await page.keyboard.type('geen adres');
    await page.keyboard.press('Enter');
    await expect(
        page.getByText('Vul een geldig e-mailadres in.'),
    ).toBeVisible();
    await expect(account.email).toBeFocused();
    await expectAccessible(page);
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type(email);
    await page.keyboard.press('Enter');
    await expect(
        page.getByRole('heading', { name: said('E-mail verzonden') }),
    ).toBeVisible();
});

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('the account asks for JavaScript', async ({ page }) => {
        await page.goto('/account/');
        await expect(
            page.getByText(
                'Voor je account heeft deze pagina JavaScript nodig.',
            ),
        ).toBeVisible();
    });
});
