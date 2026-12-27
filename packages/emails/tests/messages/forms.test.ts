import { MESSAGES } from '@minomarkt/emails/registry';
import { renderMail } from '@minomarkt/emails/render';
import { shop } from '@minomarkt/emails/tests/shop';
import { sampleValues } from '@minomarkt/emails/tests/written';
import { textsIn } from '@minomarkt/emails/texts/index';
import { directionOf, LOCALES } from '@minomarkt/shared/values/locale';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { describe, expect, it } from 'vitest';

describe.each(LOCALES)('the mails of a form in %s', (locale) => {
    const { newsletter, received } = textsIn(locale).requests;

    it.each([
        [MessageKind.FormReceipt, received.subject, received.closing],
        [
            MessageKind.NewsletterConfirm,
            newsletter.subject,
            newsletter.button,
        ],
    ])('%s is whole', async (kind, title, words) => {
        const message = MESSAGES.find(kind);
        if (message.channel !== MessageChannel.Email) {
            throw new Error(`${kind} is not a mail`);
        }
        const { html, subject, text } = await renderMail(
            message,
            sampleValues(kind),
            shop,
            locale,
        );
        expect(subject).toBe(title);
        expect(text).toContain(words);
        expect(html).toContain(` lang="${locale}"`);
        expect(html).toContain(` dir="${directionOf(locale)}"`);
        expect(text).not.toMatch(/\{shop\}|received\.|newsletter\./);
    });
});
