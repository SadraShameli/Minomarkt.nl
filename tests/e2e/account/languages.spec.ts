import {
    explicitLocalePath,
    localizedPath,
} from '@minomarkt/shared/locale-path';
import { Locale } from '@minomarkt/shared/values/locale';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { messagesIn } from '@minomarkt/web/src/lib/i18n/messages/index';
import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures/shop.ts';
import { expectNothingSideways } from '../fixtures/sideways.ts';
import { ONE_PROJECT } from '../menu/shop-data.ts';
import {
    AccountPage,
    CUSTOMER_PAGES,
    inventEmail,
    inventPassword,
    said,
} from './account-page.ts';

const LONGEST_MS = 240_000;
const SMALLEST_PHONE = { height: 568, width: 320 };
const DIRECTIONS = [
    [Locale.English, 'ltr'],
    [Locale.Arabic, 'rtl'],
] as const;

function button(page: Page, name: string) {
    return page.getByRole('main').getByRole('button', { exact: true, name });
}

async function askLink(
    page: Page,
    locale: Locale,
    email: string,
): Promise<void> {
    const { common, signIn } = messagesIn(locale);
    await page.goto(localizedPath('/account/', locale));
    await page
        .getByRole('main')
        .getByLabel(said(common.email))
        .first()
        .fill(email);
    await button(page, signIn.card.next).click();
    await expect(page.getByText(said(signIn.sent.text))).toBeVisible();
}

for (const [locale, direction] of DIRECTIONS) {
    const { account, common, link, signIn } = messagesIn(locale);

    test.describe(`in ${locale}`, () => {
        test('a link and a password both come back in the language', async ({
            messages,
            page,
        }) => {
            const mails = new AccountPage(page, messages);
            const email = inventEmail();
            const signOut = page
                .getByRole('button', { name: account.frame.signOut })
                .filter({ visible: true })
                .first();

            await askLink(page, locale, email);
            const address = await mails.linkInMail(
                MessageKind.SignInLinkNew,
                email,
            );
            expect(new URL(address).pathname).toBe(
                localizedPath('/account/link/open', locale),
            );
            await page.goto(address);
            await expect(page.locator('html')).toHaveAttribute('lang', locale);
            await expect(page.locator('html')).toHaveAttribute(
                'dir',
                direction,
            );
            await button(page, link.kinds.newAccount.button).click();
            await expect(signOut).toBeVisible();
            await expect(page).toHaveURL(
                new RegExp(`${localizedPath('/account/', locale)}$`),
            );

            const password = inventPassword();
            await page.goto(
                localizedPath('/account/wachtwoord-vergeten/', locale),
            );
            await page
                .getByRole('main')
                .getByLabel(said(common.email))
                .first()
                .fill(email);
            await button(page, signIn.newPassword.ask.button).click();
            await expect(
                page.getByText(said(signIn.newPassword.sent)),
            ).toBeVisible();
            await page.goto(
                await mails.linkInMail(MessageKind.PasswordReset, email),
            );
            const fields = page.locator('[autocomplete="new-password"]');
            await fields.first().fill(password);
            await fields.last().fill(password);
            await button(page, signIn.newPassword.choose.button).click();
            await expect(
                page.getByText(signIn.newPassword.changed).first(),
            ).toBeVisible();

            await page.goto(localizedPath('/account/', locale));
            await signOut.click();
            await button(page, signIn.card.withPassword).click();
            await page
                .getByRole('main')
                .getByLabel(said(common.email))
                .first()
                .fill(email);
            await page
                .locator('[autocomplete="current-password"]')
                .fill(password);
            await button(page, signIn.card.signIn).click();
            await expect(signOut).toBeVisible();
            await expect(page).toHaveURL(
                new RegExp(`${localizedPath('/account/', locale)}$`),
            );
        });

        test('a used link offers the form in the language', async ({
            messages,
            newVisitor,
            page,
        }) => {
            const mails = new AccountPage(page, messages);
            const email = inventEmail();
            await askLink(page, locale, email);
            const address = await mails.linkInMail(
                MessageKind.SignInLinkNew,
                email,
            );
            await page.goto(address);
            await button(page, link.kinds.newAccount.button).click();
            await expect(page).toHaveURL(
                new RegExp(`${localizedPath('/account/', locale)}$`),
            );

            const other = await newVisitor();
            await other.goto(address);
            await expect(
                other.getByText(said(link.dead.signInUsed)),
            ).toBeVisible();
            await expect(button(other, signIn.card.next)).toBeVisible();
        });

        test('a return from Google that began elsewhere is explained', async ({
            page,
        }) => {
            await page.goto(localizedPath('/account/?google=mislukt', locale));
            await expect(
                page.getByText(
                    messagesIn(locale).problems.account.signInFailedGoogle,
                ),
            ).toBeVisible();
        });
    });
}

test.describe('the smallest phone', () => {
    test.use({ viewport: SMALLEST_PHONE });

    test('every page of a customer fits in every language', async ({
        messages,
        page,
    }, { project }) => {
        test.skip(
            project.name !== ONE_PROJECT,
            'The test chooses the width of its screen itself.',
        );
        test.setTimeout(LONGEST_MS);
        await new AccountPage(page, messages).makeAccount(
            MessageKind.SignInLinkNew,
        );
        for (const locale of Object.values(Locale)) {
            for (const address of CUSTOMER_PAGES) {
                await page.goto(explicitLocalePath(address, locale));
                await expect(page.locator('html')).toHaveAttribute(
                    'lang',
                    locale,
                );
                await expect(
                    page.getByRole('main').getByRole('heading').first(),
                ).toBeVisible();
                await expectNothingSideways(page);
            }
        }
    });
});
