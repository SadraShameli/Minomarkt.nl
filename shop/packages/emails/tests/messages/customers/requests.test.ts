import { describe, expect, it } from 'vitest';

import {
    LINK_MINUTES,
    PRIVACY_FILE_MINUTES,
    validityText,
} from '@minomarkt/shared/link-validity';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';

import { newsletterTemplate } from '@minomarkt/emails/messages/customers/newsletter-template';
import { shop } from '@minomarkt/emails/tests/shop';
import { writtenMail } from '@minomarkt/emails/tests/written';

describe('mails about forms, privacy and stock', () => {
    it.each([
        [
            MessageKind.PrivacyConfirmCopy,
            'Je vroeg om een kopie van je gegevens.',
        ],
        [MessageKind.PrivacyConfirmErase, '7 jaar bewaren voor de belasting'],
        [MessageKind.PrivacyErased, 'omdat de Belastingdienst dat vraagt'],
        [MessageKind.PrivacyCopyReady, validityText(PRIVACY_FILE_MINUTES)],
        [
            MessageKind.StockAlertConfirm,
            validityText(LINK_MINUTES[LinkKind.StockAlert]),
        ],
        [MessageKind.StockAlertBack, 'dit gerecht is weer te bestellen'],
        [MessageKind.FormReceipt, 'nemen zo snel mogelijk contact met je op'],
    ])('%s says: %s', async (kind, words) => {
        const { text } = await writtenMail(kind);
        expect(text.replaceAll(/\s+/g, ' ')).toContain(words);
    });

    it.each([MessageKind.StockAlertConfirmed, MessageKind.StockAlertBack])(
        '%s lets everybody stop the stock alert',
        async (kind) => {
            const { text } = await writtenMail(kind);
            expect(text).toContain('Meld je af');
            expect(text).not.toContain('Pas je meldingen aan');
        },
    );

    it('tells the shop when a request is doubtful', async () => {
        const doubtful = await writtenMail(MessageKind.ShopFormDoubtful);
        expect(doubtful.subject).toBe('Te controleren: Contact');
        expect(doubtful.text).toContain('Kies dan Terug naar inbox');
    });

    it('gives the shop a phone number that can be called', async () => {
        const { html } = await writtenMail(MessageKind.ShopFormNew, 'Catering');
        expect(html).toContain('href="tel:+31200001042"');
    });

    it('opens with the form and the page, and repeats no phone number', async () => {
        const { subject, text } = await writtenMail(
            MessageKind.ShopFormNew,
            'Catering',
        );
        expect(subject).toBe('Nieuw formulier: Cateringaanvraag');
        expect(text).toContain('Formulier: Cateringaanvraag');
        expect(text).toContain('example.test/catering');
        expect(text.match(/Telefoon/g)).toHaveLength(1);
    });
});

describe('the newsletter template for Brevo', () => {
    it('has the link of Brevo in the button and the sender of today', async () => {
        const template = await newsletterTemplate(shop);
        expect(template.html).toContain('href="{{ params.DOIurl }}"');
        expect(template).toMatchObject({
            sender: {
                email: 'nieuwsbrief@example.test',
                name: 'Voorbeeldwinkel',
            },
            subject: 'Bevestig je aanmelding voor onze nieuwsbrief',
            tag: 'optin',
        });
    });
});
