import type { MailOrSmsKind } from '@minomarkt/emails/define';
import { countParts, MOST_PARTS } from '@minomarkt/emails/lib/sms-text';
import { messages } from '@minomarkt/emails/messages/index';
import { renderMail } from '@minomarkt/emails/render';
import { samples } from '@minomarkt/emails/samples/index';
import { orderSamples } from '@minomarkt/emails/samples/order-messages';
import { shop as example } from '@minomarkt/emails/tests/shop';
import { textsIn } from '@minomarkt/emails/texts/index';
import { splitLocale } from '@minomarkt/shared/locale-path';
import { flatTexts } from '@minomarkt/shared/tests/message-checks';
import {
    DEFAULT_LOCALE,
    directionOf,
    type Locale,
    LOCALES,
} from '@minomarkt/shared/values/locale';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { describe, expect, it } from 'vitest';

const PARTS = [
    'order',
    'orders',
    'payments',
    'receipts',
    'review',
    'sms',
] as const;
const SHORTEST_SENTENCE = 12;
const ONE_SMS = 160;
const WITHOUT_LANGUAGE = /^\/(?:_next|api|mail)\//;
const CODE_IN_TEXT = /[{}]|<\/?link>|\b(?:order|orders|payments|receipts)\.\w/;
const OTHER_LETTERS: ReadonlySet<Locale> = new Set(['ar', 'fa', 'uk']);

const shop = { ...example, name: 'Mino Grill & Pizza' };
const translated = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE);

const kinds = new Set<string>([
    ...Object.keys(orderSamples),
    MessageKind.ReviewRequest,
]);
const ofOrder = messages.filter(({ kind }) => kinds.has(kind));

const mails = ofOrder.flatMap((message) =>
    message.channel === MessageChannel.Email
        ? (samples[message.kind] ?? []).map(({ name, values }) => ({
              kind: message.kind,
              message,
              name,
              values,
          }))
        : [],
);

function sentencesIn(locale: Locale): string[] {
    const texts = textsIn(locale);

    return PARTS.flatMap((part) => flatTexts(texts[part]))
        .flatMap(([, text]) => text.split(/\{\w+\}|<\/?\w+>/))
        .map((words) => words.trim())
        .filter((words) => words.length >= SHORTEST_SENTENCE);
}

function dutchLeftIn(locale: Locale): string[] {
    const own = new Set(sentencesIn(locale));

    return sentencesIn(DEFAULT_LOCALE).filter((words) => !own.has(words));
}

function pagesIn(html: string): string[] {
    return [...html.matchAll(/ href="([^"]+)"/g)]
        .map(([, address = '']) => new URL(address.replaceAll('&amp;', '&')))
        .filter(
            ({ origin, pathname }) =>
                origin === shop.siteUrl && !WITHOUT_LANGUAGE.test(pathname),
        )
        .map(({ pathname }) => pathname);
}

function smsIn(
    locale: Locale,
    kind: MailOrSmsKind,
    change: object = {},
    index = 0,
): string {
    const message = messages.find((one) => one.kind === kind);
    if (message?.channel !== MessageChannel.Sms) {
        throw new Error(`${kind} is not an SMS`);
    }
    return message.write(
        { ...(samples[kind]?.[index]?.values as object), ...change },
        shop,
        locale,
    );
}

describe.each(LOCALES)('every mail of an order, in %s', (locale) => {
    const dutch = dutchLeftIn(locale);

    it.each(mails)('$kind, $name', async ({ message, values }) => {
        const { html, subject, text } = await renderMail(
            message,
            values,
            shop,
            locale,
        );
        const words = `${subject}\n${text}`;
        expect(html).toContain(` lang="${locale}"`);
        expect(html).toContain(` dir="${directionOf(locale)}"`);
        expect(words).not.toMatch(CODE_IN_TEXT);
        for (const sentence of dutch) {
            expect(words).not.toContain(sentence);
        }
        for (const page of pagesIn(html)) {
            expect(splitLocale(page).locale ?? DEFAULT_LOCALE).toBe(locale);
        }
    });
});

describe.each(translated)('the mail with a receipt, in %s', (locale) => {
    it('keeps numbers and addresses from left to right', async () => {
        const mail = mails.find(({ kind }) => kind === MessageKind.Receipt);
        if (!mail) {
            throw new Error('There is no mail with a receipt');
        }
        const { html } = await renderMail(
            mail.message,
            mail.values,
            shop,
            locale,
        );
        const kept = [...html.matchAll(/<span dir="ltr">(.*?)<\/span>/gs)]
            .map(([, words = '']) => words.replaceAll(/[\u2066\u2069]/g, ''))
            .join('\n');
        for (const detail of [
            '1234 AB Voorbeeldstad',
            '+31200001042',
            'V-2027-0042',
            'KvK 00000000',
        ]) {
            expect(kept).toContain(detail);
        }
    });
});

describe.each(['ar', 'fa'] as const)('the order number, in %s', (locale) => {
    it('keeps its sign in front, also in a subject', async () => {
        const mail = mails.find(({ kind }) => kind === MessageKind.OrderReady);
        if (!mail) {
            throw new Error('There is no mail about a ready order');
        }
        const { subject, text } = await renderMail(
            mail.message,
            mail.values,
            shop,
            locale,
        );
        expect(subject).toContain('\u2066#1042\u2069');
        expect(text.replaceAll('\u2066#1042\u2069', '')).not.toContain('#1042');
    });
});

describe.each(LOCALES)('every SMS of an order, in %s', (locale) => {
    const kindsOfSms = [
        MessageKind.OrderCancelledSms,
        MessageKind.OrderConfirmedSms,
        MessageKind.OrderDelayedSms,
        MessageKind.OrderReadySms,
    ] as const;

    it.each([
        MessageKind.OrderReadySms,
        MessageKind.OrderCancelledSms,
    ] as const)('%s about one thing fits one part', (kind) => {
        const index = kind === MessageKind.OrderCancelledSms ? 1 : 0;
        expect(countParts(smsIn(locale, kind, {}, index))).toBe(1);
    });

    it.each(kindsOfSms)('%s never needs more than three parts', (kind) => {
        for (const name of ['n'.repeat(40), 'Шш'.repeat(20), 'م'.repeat(60)]) {
            const address =
                '/afrekenen/bestelling-ontvangen/104200/?code=order_voorbeeldvoorbeeldvoorbeeld';
            const text = smsIn(locale, kind, {
                address,
                name,
                number: '104200',
            });
            expect(countParts(text)).toBeLessThanOrEqual(MOST_PARTS);
            expect(text).not.toMatch(CODE_IN_TEXT);
        }
    });

    it('uses the long size of a part when the language can', () => {
        const text = smsIn(locale, MessageKind.OrderReadySms);
        expect(countParts(text.padEnd(ONE_SMS, 'a'))).toBe(
            OTHER_LETTERS.has(locale) ? MOST_PARTS : 1,
        );
    });

    it('opens the order in that language', () => {
        const text = smsIn(locale, MessageKind.OrderConfirmedSms);
        const address = /https:\/\/\S+/.exec(text)?.[0] ?? '';
        expect(
            splitLocale(new URL(address).pathname).locale ?? DEFAULT_LOCALE,
        ).toBe(locale);
    });

    it('says who to call for the rest of a long note', () => {
        const text = smsIn(locale, MessageKind.OrderNoteSms, {
            note: 'ш'.repeat(500),
        });
        expect(countParts(text)).toBeLessThanOrEqual(MOST_PARTS);
        expect(text).toContain(shop.phone);
    });
});

describe('the name in an SMS', () => {
    it('keeps its own letters beside others like it', () => {
        expect(
            smsIn('uk', MessageKind.OrderReadySms, { name: 'Олена' }),
        ).toContain('Олена');
        expect(
            smsIn('ar', MessageKind.OrderReadySms, { name: 'ليلى' }),
        ).toContain('ليلى');
    });

    it('loses its marks in Turkish and Polish', () => {
        expect(
            smsIn('tr', MessageKind.OrderReadySms, { name: 'Işıl' }),
        ).toContain('Merhaba Isil!');
        expect(
            smsIn('pl', MessageKind.OrderReadySms, { name: 'Łukasz' }),
        ).toContain('Lukasz!');
    });
});
