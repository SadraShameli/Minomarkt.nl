import { MailRoute, senderOf } from '@minomarkt/emails/lib/sender';
import { messages } from '@minomarkt/emails/messages/index';
import { samples } from '@minomarkt/emails/samples/index';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { describe, expect, it } from 'vitest';

import { shop } from '../shop.ts';

const mails = messages
    .filter(({ channel }) => channel === MessageChannel.Email)
    .flatMap(({ kind }) =>
        (samples[kind] ?? []).map(({ name, values }) => ({
            kind,
            name,
            values,
        })),
    );

const ANSWERED_TO_THE_CUSTOMER: Readonly<Record<string, string>> = {
    [MessageKind.ShopAccountNew]: 'noor@example.test',
    [MessageKind.ShopEmailByHand]: 'oud@example.test',
    [MessageKind.ShopFormDoubtful]: 'noor@example.test',
    [MessageKind.ShopFormNewsletter]: 'noor@example.test',
    [MessageKind.ShopOptOutFailed]: 'noor@example.test',
    [MessageKind.ShopOrderCancelled]: 'noor@example.test',
    [MessageKind.ShopOrderFailed]: 'noor@example.test',
    [MessageKind.ShopOrderNew]: 'noor@example.test',
};

const DIFFERS_PER_SAMPLE: ReadonlySet<string> = new Set([
    MessageKind.ShopFormNew,
    MessageKind.ShopPasswordChanged,
]);

function replyTo(kind: string, sample: string): string | undefined {
    const mail = mails.find((one) => one.kind === kind && one.name === sample);
    return mail && senderOf(mail, mail.values, shop).replyTo;
}

describe('the sender of a mail', () => {
    it.each(mails)('$kind, $name', ({ kind, values }) => {
        const sender = senderOf({ kind }, values, shop);
        expect(sender.from).toBe('"Voorbeeldwinkel" <winkel@example.test>');
        expect(sender.route).toBe(
            kind === MessageKind.ReviewRequest
                ? MailRoute.Broadcast
                : MailRoute.Transactional,
        );
        if (!DIFFERS_PER_SAMPLE.has(kind)) {
            expect(sender.replyTo).toBe(
                ANSWERED_TO_THE_CUSTOMER[kind] ?? shop.email,
            );
        }
    });

    it.each([
        [MessageKind.ShopFormNew, 'Contact', 'noor@example.test'],
        [MessageKind.ShopFormNew, 'Catering', shop.email],
        [MessageKind.ShopPasswordChanged, 'Klant', 'noor@example.test'],
        [MessageKind.ShopPasswordChanged, 'Medewerker', shop.email],
    ])('%s, %s: answers go to %s', (kind, sample, address) => {
        expect(replyTo(kind, sample)).toBe(address);
    });

    it('sends nothing while the shop has no address', () => {
        const [mail] = mails;
        expect(() =>
            senderOf({ kind: MessageKind.SignInLink }, mail?.values, {
                ...shop,
                email: '',
            }),
        ).toThrow('email address of the shop');
    });

    it('sends from the own domain, and answers go to the shop', () => {
        const { from, replyTo } = senderOf(
            { kind: MessageKind.SignInLink },
            {},
            shop,
            'mail@example.test',
        );
        expect(from).toBe('"Voorbeeldwinkel" <mail@example.test>');
        expect(replyTo).toBe(shop.email);
    });

    it('keeps the sender whole when the name has quotes', () => {
        const { from } = senderOf(
            { kind: MessageKind.SignInLink },
            {},
            {
                ...shop,
                name: 'De "Pan"',
            },
        );
        expect(from).toBe('"De Pan" <winkel@example.test>');
    });
});
