import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import { DrawingName } from '~/components/drawings';
import { contactOptions } from '~/views/contact/contact-options';

const ROUTE = 'https://route.example.test/';
const CHAT = 'https://chat.example.test/';
const COMPANY = {
    address: {
        city: 'Voorbeeldstad',
        latitude: null,
        locality: '',
        longitude: null,
        postcode: '1234 AB',
        street: 'Voorbeeldstraat 1',
    },
    email: 'winkel@example.test',
    phone: '0200001234',
    socials: [{ icon: 'whatsapp', name: 'WhatsApp', url: CHAT }] as const,
};

const WORDS = {
    common: translatorIn(Locale.Dutch, 'common'),
    t: translatorIn(Locale.Dutch, 'pages'),
};

type Company = Parameters<typeof contactOptions>[0];

function drawingsOf(changed: Partial<Company>): DrawingName[] {
    return contactOptions(
        { ...COMPANY, socials: [...COMPANY.socials], ...changed },
        ROUTE,
        '',
        WORDS,
    ).map(({ drawing }) => drawing);
}

describe('contactOptions', () => {
    it('gives four ways, with WhatsApp and the route in a new tab', () => {
        const options = contactOptions(
            { ...COMPANY, socials: [...COMPANY.socials] },
            ROUTE,
            '',
            WORDS,
        );
        expect(
            options.map(({ address, opensNewTab, title }) => [
                title,
                address,
                opensNewTab,
            ]),
        ).toEqual([
            ['Bel ons', 'tel:0200001234', false],
            ['WhatsApp', CHAT, true],
            ['E-mail', 'mailto:winkel@example.test', false],
            ['Route', ROUTE, true],
        ]);
    });

    it('leaves out each way that is not filled in', () => {
        const { Chat, Envelope, Receiver, Route } = DrawingName;
        expect(drawingsOf({ phone: '' })).toEqual([Chat, Envelope, Route]);
        expect(drawingsOf({ socials: [] })).toEqual([
            Receiver,
            Envelope,
            Route,
        ]);
        expect(drawingsOf({ email: '' })).toEqual([Receiver, Chat, Route]);
        expect(
            drawingsOf({ address: { ...COMPANY.address, street: '' } }),
        ).toEqual([Receiver, Chat, Envelope]);
    });

    it('takes the text of the owner for the phone', () => {
        const [phone] = contactOptions(
            { ...COMPANY, socials: [] },
            ROUTE,
            'Even bellen',
            WORDS,
        );
        expect(phone?.title).toBe('Even bellen');
    });
});
