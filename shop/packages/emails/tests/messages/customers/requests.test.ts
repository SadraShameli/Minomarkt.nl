import { describe, expect, it } from 'vitest';

import {
    LINK_MINUTES,
    PRIVACY_FILE_MINUTES,
    validityText,
} from '@minomarkt/shared/link-validity';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';

import { newsletterTemplate } from '../../../src/messages/customers/newsletter-template.ts';
import { shop } from '../../shop.ts';
import { writtenMail } from '../../written.ts';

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

    it('lets a guest stop and a customer change the stock alerts', async () => {
        const kind = MessageKind.StockAlertConfirmed;
        const guest = await writtenMail(kind, 'Zonder account');
        const customer = await writtenMail(kind, 'Met account');
        expect(guest.text).toContain('Meld je af');
        expect(customer.text).toContain('Pas je meldingen aan');
        expect(customer.text).not.toContain('Meld je af');
    });

    it('tells the shop when a request is doubtful', async () => {
        const doubtful = await writtenMail(MessageKind.ShopFormDoubtful);
        expect(doubtful.subject).toBe(
            '[Voorbeeldwinkel] Te controleren: Contact',
        );
        expect(doubtful.text).toContain('Kies dan Terug naar inbox');
    });

    it('gives the shop a phone number that can be called', async () => {
        const { html } = await writtenMail(MessageKind.ShopFormNew, 'Catering');
        expect(html).toContain('href="tel:+31200001042"');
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
