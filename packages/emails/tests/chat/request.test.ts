import { CHAT_MESSAGES } from '@minomarkt/emails/registry';
import { AlertKind, ChatTopic } from '@minomarkt/shared/values/message-kinds';
import { describe, expect, it } from 'vitest';

import { shop } from '../shop.ts';
import { chatSamples } from './samples.ts';
import { writtenAlert } from './written.ts';

const WHY = 'We konden niet automatisch controleren of deze inzending echt is.';

function linesOf(name: string): string[] {
    return writtenAlert(AlertKind.RequestNew, name)
        .text.split('\n')
        .filter((line) => line !== '');
}

describe('a new request', () => {
    it('names the form, the time, the phone number and the answers', () => {
        expect(linesOf('Catering')).toEqual([
            '📝 <b>Nieuwe inzending: Cateringaanvraag</b>',
            '📞 <b>+31200001042</b>',
            'Ingediend op 9 januari 2027 · 17:00',
            '<b>Naam: </b>Noor Voorbeeld',
            '<b>Datum: </b>30/01/2027',
            '<b>Aantal personen: </b>25',
        ]);
    });

    it('opens in the chat and in the dashboard', () => {
        const { buttons } = writtenAlert(AlertKind.RequestNew, 'Contact');
        expect(buttons).toEqual([
            { content: '2:s:fr:aanvraag_1:', text: 'Bekijk inzending' },
            {
                content: 'https://dashboard.example.test/aanvragen/aanvraag_1',
                text: 'Open in het dashboard',
            },
        ]);
    });

    it('starts with why it is doubtful', () => {
        const [title, first] = linesOf('Twijfelachtig');
        expect(title).toBe('⚠️ <b>Te controleren: Contact</b>');
        expect(first).toContain(WHY);
        expect(first).toContain('Kies dan Terug naar inbox.');
        expect(linesOf('Contact').join(' ')).not.toContain(WHY);
    });

    it('cuts a long answer and says where the rest is', () => {
        const lines = linesOf('Lang bericht');
        const answer = lines.find((line) => line.includes('Bericht:')) ?? '';
        expect(answer.length).toBeLessThan(730);
        expect(answer).toMatch(/…$/);
        expect(lines.at(-1)).toBe(
            '<i>Lees het volledige antwoord in het dashboard.</i>',
        );
    });

    it('keeps an answer in Arabic letters in its own direction', () => {
        const [sample] = chatSamples[AlertKind.RequestNew] ?? [];
        const { request } = sample?.values as { request: object };
        const answers = [{ label: 'Bericht', value: 'بدون بصل.' }];
        const { text } = CHAT_MESSAGES.find(AlertKind.RequestNew).write(
            { request: { ...request, answers } },
            shop,
        );
        expect(text).toContain('<b>Bericht: </b>\u2068بدون بصل.\u2069');
    });

    it('writes what a visitor typed as plain text', () => {
        const [sample] = chatSamples[AlertKind.RequestNew] ?? [];
        const { request } = sample?.values as { request: object };
        const answers = [{ label: 'Bericht', value: '<a href="x">klik</a>' }];
        const { text } = CHAT_MESSAGES.find(AlertKind.RequestNew).write(
            { request: { ...request, answers } },
            shop,
        );
        expect(text).toContain('&lt;a href=&quot;x&quot;&gt;klik&lt;/a&gt;');
    });

    it('is silent, in the topic of the forms', () => {
        expect(CHAT_MESSAGES.find(AlertKind.RequestNew)).toMatchObject({
            isProtected: true,
            isSilent: true,
            topic: ChatTopic.Forms,
        });
    });
});

describe('a new review', () => {
    it('names the dish, the stars and whether it is a real buyer', () => {
        const { buttons, text } = writtenAlert(AlertKind.ReviewNew);
        expect(text).toContain('Nieuwe beoordeling: Pizza Voorbeeld');
        expect(text).toContain('5 van 5 sterren van Noor, een echte koper.');
        expect(buttons).toEqual([
            {
                content: 'https://dashboard.example.test/beoordelingen',
                text: 'Te controleren in het dashboard',
            },
        ]);
    });

    it('is silent and protected', () => {
        expect(CHAT_MESSAGES.find(AlertKind.ReviewNew)).toMatchObject({
            isProtected: true,
            isSilent: true,
        });
    });
});
