import type { MailOrSmsKind } from '@minomarkt/emails/define';
import { periodText } from '@minomarkt/emails/lib/period';
import { MESSAGES } from '@minomarkt/emails/registry';
import { type RenderedMail, renderMail } from '@minomarkt/emails/render';
import { shop } from '@minomarkt/emails/tests/shop';
import { sampleValues } from '@minomarkt/emails/tests/written';
import { textsIn } from '@minomarkt/emails/texts/index';
import { localizedPath } from '@minomarkt/shared/locale-path';
import {
    directionOf,
    type Locale,
    LOCALES,
} from '@minomarkt/shared/values/locale';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { describe, expect, it } from 'vitest';

function mailIn(kind: MailOrSmsKind, locale?: Locale): Promise<RenderedMail> {
    const message = MESSAGES.find(kind);
    if (message.channel !== MessageChannel.Email) {
        throw new Error(`${kind} is not a mail`);
    }
    return renderMail(message, sampleValues(kind), shop, locale);
}

describe.each(LOCALES)('a link to sign in, in %s', (locale) => {
    const { frame, signIn } = textsIn(locale);

    it.each([
        [MessageKind.SignInLink, signIn.title, signIn.button],
        [MessageKind.SignInLinkCheckout, signIn.title, signIn.button],
        [MessageKind.SignInLinkNew, signIn.newTitle, signIn.newButton],
    ])('%s is whole', async (kind, title, button) => {
        const { html, subject, text } = await mailIn(kind, locale);
        expect(subject).toBe(title);
        expect(text).toContain(button);
        expect(text).toContain(periodText(15, locale));
        expect(text).toContain(
            `${shop.siteUrl}${localizedPath('/account/link/open', locale)}?`,
        );
        expect(html).toContain(` lang="${locale}"`);
        expect(html).toContain(` dir="${directionOf(locale)}"`);
        expect(text).not.toMatch(/[{}]|<\/?link>|signIn\.|frame\./);
    });

    it('takes a new customer to the privacy page in that language', async () => {
        const { text } = await mailIn(MessageKind.SignInLinkNew, locale);
        expect(text).toContain(
            `${shop.siteUrl}${localizedPath('/privacybeleid/', locale)}`,
        );
        expect(text).toContain(frame.notAsked);
    });

    it('keeps the letters and the logo without a language', async () => {
        const { html } = await mailIn(MessageKind.SignInLink, locale);
        expect(html).toContain(`${shop.siteUrl}/mail/gabarito-latin.woff2`);
        expect(html).toContain(
            `${shop.siteUrl}/mail/gabarito-latin-ext.woff2`,
        );
    });
});

it('is Dutch without a language', async () => {
    const { html, subject } = await mailIn(MessageKind.SignInLink);
    expect(subject).toBe('Je inloglink');
    expect(html).toContain(' lang="nl"');
});
