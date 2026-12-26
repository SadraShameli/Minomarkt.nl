import { describe, expect, it } from 'vitest';

import { DrawingName } from '~/components/drawings';
import {
    contactOptions,
    otherActions,
} from '~/views/contact/contact-options';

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
    phone: '0201234567',
    socials: [{ icon: 'whatsapp', name: 'WhatsApp', url: CHAT }] as const,
};
const CALL = { title: 'Even bellen', url: 'tel:0201234567' };
const WRITE = { title: 'Stuur een bericht', url: '#bericht' };

type Company = Parameters<typeof contactOptions>[0];

function drawingsOf(changed: Partial<Company>): DrawingName[] {
    return contactOptions(
        { ...COMPANY, socials: [...COMPANY.socials], ...changed },
        ROUTE,
        [],
    ).map(({ drawing }) => drawing);
}

describe('contactOptions', () => {
    it('gives four ways, with WhatsApp and the route in a new tab', () => {
        const options = contactOptions(
            { ...COMPANY, socials: [...COMPANY.socials] },
            ROUTE,
            [],
        );
        expect(
            options.map(({ address, opensNewTab, title }) => [
                title,
                address,
                opensNewTab,
            ]),
        ).toEqual([
            ['Bel ons', 'tel:0201234567', false],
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

    it('takes the text of the owner’s own phone button', () => {
        const [phone] = contactOptions(
            { ...COMPANY, socials: [] },
            ROUTE,
            [WRITE, CALL],
        );
        expect(phone?.title).toBe('Even bellen');
    });
});

describe('otherActions', () => {
    it('keeps every button but the one for the phone', () => {
        expect(otherActions([CALL, WRITE])).toEqual([WRITE]);
    });
});
