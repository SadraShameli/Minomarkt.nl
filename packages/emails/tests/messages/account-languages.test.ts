import type { MailOrSmsKind } from '@minomarkt/emails/define';
import { periodText } from '@minomarkt/emails/lib/period';
import { MESSAGES } from '@minomarkt/emails/registry';
import { type RenderedMail, renderMail } from '@minomarkt/emails/render';
import { shop } from '@minomarkt/emails/tests/shop';
import { sampleValues } from '@minomarkt/emails/tests/written';
import { textsIn } from '@minomarkt/emails/texts/index';
import { amountText } from '@minomarkt/shared/amounts';
import {
    LINK_MINUTES,
    PRIVACY_FILE_MINUTES,
} from '@minomarkt/shared/link-validity';
import { localizedPath } from '@minomarkt/shared/locale-path';
import {
    directionOf,
    Locale,
    LOCALES,
} from '@minomarkt/shared/values/locale';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';
import { describe, expect, it } from 'vitest';

const KINDS = [
    MessageKind.AccountCreated,
    MessageKind.AccountCreatedSetPassword,
    MessageKind.EmailConfirm,
    MessageKind.EmailChangeConfirm,
    MessageKind.EmailChangeNotice,
    MessageKind.EmailChanged,
    MessageKind.PasswordReset,
    MessageKind.PasswordChanged,
    MessageKind.PrivacyConfirmCopy,
    MessageKind.PrivacyConfirmErase,
    MessageKind.PrivacyCopyReady,
    MessageKind.PrivacyErased,
    MessageKind.StockAlertConfirm,
    MessageKind.StockAlertConfirmed,
    MessageKind.StockAlertBack,
] as const;

const DUTCH =
    /(?<!\p{L})(?:je|jij|wachtwoord|gerecht|gegevens|bevestig|bestellingen|deze|niet)(?!\p{L})/iu;

function mailIn(kind: MailOrSmsKind, locale: Locale): Promise<RenderedMail> {
    const message = MESSAGES.find(kind);
    if (message.channel !== MessageChannel.Email) {
        throw new Error(`${kind} is not a mail`);
    }
    return renderMail(message, sampleValues(kind), shop, locale);
}

function linksIn(html: string): string[] {
    return [...html.matchAll(/href="(https:[^"]+)"/g)]
        .map(([, address = '']) => address.replaceAll('&amp;', '&'))
        .filter((address) => address !== shop.siteUrl);
}

describe.each(LOCALES)('the mails about an account in %s', (locale) => {
    it.each(KINDS)('%s is whole', async (kind) => {
        const { html, subject, text } = await mailIn(kind, locale);
        expect(html).toContain(` lang="${locale}"`);
        expect(html).toContain(` dir="${directionOf(locale)}"`);
        for (const written of [subject, text]) {
            expect(written).not.toMatch(
                /[{}]|<\/?\w+>|(?:account|privacy|stock)\.\w/,
            );
            if (locale !== Locale.Dutch) {
                expect(written).not.toMatch(DUTCH);
            }
        }
    });

    it.each(KINDS)('%s opens pages in that language', async (kind) => {
        const { html } = await mailIn(kind, locale);
        for (const address of linksIn(html)) {
            const { pathname } = new URL(address);
            if (!pathname.startsWith('/mail/')) {
                expect(localizedPath(pathname, locale)).toBe(pathname);
            }
        }
    });

    it.each([
        [MessageKind.PasswordReset, LINK_MINUTES[LinkKind.SetPassword]],
        [
            MessageKind.AccountCreatedSetPassword,
            LINK_MINUTES[LinkKind.SetPassword],
        ],
        [MessageKind.EmailChangeConfirm, LINK_MINUTES[LinkKind.EmailChange]],
        [MessageKind.EmailChangeNotice, LINK_MINUTES[LinkKind.EmailUndo]],
        [MessageKind.PrivacyCopyReady, PRIVACY_FILE_MINUTES],
        [MessageKind.StockAlertConfirm, LINK_MINUTES[LinkKind.StockAlert]],
    ])('%s says how long it works', async (kind, minutes) => {
        const { text } = await mailIn(kind, locale);
        expect(text).toContain(periodText(minutes, locale));
    });

    it('offers to stop a stock alert, with the price of the dish', async () => {
        const { text } = await mailIn(MessageKind.StockAlertBack, locale);
        expect(text).toContain(
            `${shop.siteUrl}${localizedPath('/voorraadmelding/', locale)}?stop=`,
        );
        expect(text).toContain(amountText(1150, { locale }));
        expect(text).toContain(textsIn(locale).stock.back.button);
    });

    it('names phone and email after a changed address', async () => {
        const { html, text } = await mailIn(MessageKind.EmailChanged, locale);
        expect(html).toContain(`<span dir="ltr">${shop.phone}</span>`);
        expect(text).toContain(shop.email);
    });
});
