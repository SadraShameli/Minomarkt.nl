import { MessageGroup } from '@minomarkt/emails/define';
import { ALERT_MAILS } from '@minomarkt/emails/lib/alerts';
import { messages } from '@minomarkt/emails/messages/index';
import { MESSAGES } from '@minomarkt/emails/registry';
import { renderMail } from '@minomarkt/emails/render';
import { samples } from '@minomarkt/emails/samples/index';
import { inventShopOrder } from '@minomarkt/emails/samples/orders';
import { shop } from '@minomarkt/emails/tests/shop';
import { sampleValues, writtenMail } from '@minomarkt/emails/tests/written';
import { MessagesSettings } from '@minomarkt/shared/settings/messages';
import {
    AlertKind,
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { describe, expect, it } from 'vitest';
import * as z from 'zod';

const OFF: ReadonlySet<string> = new Set([
    MessageKind.ShopFormNewsletter,
    MessageKind.ShopOrderDue,
    MessageKind.ShopPaymentCheck,
    MessageKind.ShopPaymentLate,
    MessageKind.ShopSmsFailed,
    MessageKind.ShopWelcomeTwice,
]);

const start = MessagesSettings.parse({}).kinds;

const shopKinds = messages
    .filter(({ group }) => group === MessageGroup.Shop)
    .map(({ kind }) => kind);

const everySample = shopKinds.flatMap((kind) =>
    (samples[kind] ?? []).map(({ name }) => ({ kind, name })),
);

describe('mails to the shop', () => {
    it.each(shopKinds)('%s starts as the contract says', (kind) => {
        expect(start[kind]).toBe(!OFF.has(kind));
    });

    it('adds the full order to a payment warning for the shop', async () => {
        const kind = MessageKind.ShopPaymentCheck;
        const message = MESSAGES.find(kind);
        if (message.channel !== MessageChannel.Email) {
            throw new Error('Expected a shop email');
        }
        const order = inventShopOrder({
            origin: { source: 'campaign', detail: 'example / menu' },
        });
        const mail = await renderMail(
            message,
            sampleValues(kind),
            shop,
            'nl',
            order,
        );
        for (const part of [
            'example / menu',
            'noor@example.test',
            order.contact.phone,
            'Graag zonder ui.',
            'tr_voorbeeld',
        ]) {
            expect(mail.text).toContain(part);
        }
    });

    it('has a mail for every alert except a new request', () => {
        const without = Object.values(AlertKind).filter(
            (alert) => ALERT_MAILS[alert] === null,
        );
        expect(without).toEqual([AlertKind.RequestNew]);
    });

    it.each(everySample)(
        '$kind, $name: has a button and a subject',
        async ({ kind, name }) => {
            const { subject, text } = await writtenMail(kind, name);
            expect(subject.trim()).not.toBe('');
            expect(text).toMatch(
                /https:\/\/(?:dashboard\.example\.test\/|example\.test\/winkelmail\/)/,
            );
        },
    );

    it.each([
        [
            MessageKind.ShopOrderNew,
            '[Voorbeeldwinkel]: Je hebt een nieuwe bestelling: #1042',
        ],
        [
            MessageKind.ShopOrderCancelled,
            '[Voorbeeldwinkel]: bestelling #1042 is geannuleerd',
        ],
        [
            MessageKind.ShopOrderFailed,
            '[Voorbeeldwinkel]: bestelling #1042 is mislukt',
        ],
        [
            MessageKind.ShopPointsShort,
            'Mino Punten-saldo onvoldoende: bestelling #1042',
        ],
        [
            MessageKind.ShopEmailByHand,
            'E-mailadres van een klant handmatig terugzetten',
        ],
        [
            MessageKind.ShopStockOut,
            '[Voorbeeldwinkel] Uitverkocht: Pizza Voorbeeld',
        ],
    ])('%s has the subject: %s', async (kind, subject) => {
        expect((await writtenMail(kind)).subject).toBe(subject);
    });

    it.each([
        [MessageKind.ShopRefundFailed, 'betaal het bedrag zo nodig zelf terug'],
        [MessageKind.ShopStockOut, 'uit op Thuisbezorgd'],
        [MessageKind.ShopStockBelow, 'Bel de klant als het niet meer lukt'],
        [
            MessageKind.ShopPointsShort,
            'nodig 120 punten, beschikbaar 80 punten',
        ],
        [MessageKind.ShopOptOutFailed, 'Haal het adres daar zelf van de lijst'],
        [MessageKind.ShopPaymentWayOn, 'Heb jij dit niet gedaan?'],
        [MessageKind.ShopSmsFailed, 'Bel de klant'],
        [MessageKind.ShopEmailByHand, 'Doe dit zelf bij de klant'],
    ])('%s says what to do', async (kind, words) => {
        expect((await writtenMail(kind)).text).toContain(words);
    });

    it.each([
        [MessageKind.ShopAccountNew, 'subject', 'account: noor@example.test'],
        [
            MessageKind.ShopPasswordChanged,
            'text',
            'noor@example.test heeft via een link',
        ],
    ] as const)('%s names who has no name yet', async (kind, part, words) => {
        const message = MESSAGES.find(kind);
        if (message.channel !== MessageChannel.Email) {
            throw new Error(`${kind} is not a mail`);
        }
        const mail = await renderMail(
            message,
            { ...z.looseObject({}).parse(sampleValues(kind)), name: '' },
            shop,
        );
        expect(mail[part]).toContain(words);
        expect(mail.text).not.toContain('Naam:');
    });
});
