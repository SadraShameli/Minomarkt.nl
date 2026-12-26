import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { describe, expect, it } from 'vitest';

import { pageOf, type Screen, toMessage } from '../../src/telegram/screen.ts';
import { toText } from '../../src/telegram/screen-text.ts';

const screen: Screen = {
    back: [{ data: '2:s:hm::', text: 'Hoofdmenu' }],
    isPrivate: true,
    isProtected: true,
    items: [{ data: '2:s:oc:1234:', text: '#1234' }],
    pages: { code: ScreenCode.Open, page: 2, subject: 'now', total: 3 },
    rows: [
        [
            { data: '2:a:os:1234.ready:', style: 'success', text: 'Klaar' },
            { text: 'Website', url: 'https://example.test/' },
            { copy: '+31200000000', text: 'Kopieer' },
        ],
    ],
    sections: [{ lines: ['Eén bestelling'] }],
    sign: '⏳',
    title: 'Openstaand',
};

describe('a screen as message', () => {
    it('holds every kind of button', () => {
        const { content, isPrivate, isProtected } = toMessage(screen);
        expect(content.text).toBe('⏳ <b>Openstaand</b>\n\nEén bestelling');
        expect(content.link_preview_options).toEqual({ is_disabled: true });
        expect(content.reply_markup?.inline_keyboard).toEqual([
            [{ callback_data: '2:s:oc:1234:', text: '#1234' }],
            [
                {
                    callback_data: '2:a:os:1234.ready:',
                    style: 'success',
                    text: 'Klaar',
                },
                { text: 'Website', url: 'https://example.test/' },
                { copy_text: { text: '+31200000000' }, text: 'Kopieer' },
            ],
            [
                { callback_data: '2:s:op:now:', text: '‹ Vorige' },
                { disabled: {}, text: 'Pagina 2/3' },
                { callback_data: '2:s:op:now:3', text: 'Volgende ›' },
            ],
            [{ callback_data: '2:s:hm::', text: 'Hoofdmenu' }],
        ]);
        expect({ isPrivate, isProtected }).toEqual({
            isPrivate: true,
            isProtected: true,
        });
    });

    it('has no keyboard without buttons', () => {
        const { content } = toMessage({
            isPrivate: false,
            isProtected: false,
            sections: [{ lines: ['x'.repeat(10)] }],
            title: '',
        });
        expect(content).not.toHaveProperty('reply_markup');
        expect(content.text).toBe('x'.repeat(10));
    });

    it('shortens 5,000 characters', () => {
        const { content } = toMessage({
            ...screen,
            sections: [{ lines: ['woord '.repeat(834)] }],
        });
        expect(content.text).toMatch(/<i>…ingekort<\/i>$/);
    });

    it('refuses more than five rows', () => {
        const row = [{ data: '2:d:::', text: 'Sluiten' }];
        expect(() =>
            toMessage({ ...screen, rows: [row, row, row, row] }),
        ).toThrow('at most 5');
    });
});

describe('a screen as plain text', () => {
    it('holds the same words and buttons', () => {
        expect(toText(screen)).toBe(
            [
                '⏳ Openstaand',
                '',
                'Eén bestelling',
                '',
                '[#1234]',
                '[Klaar] [Website: https://example.test/] [Kopieer: +31200000000]',
                '[‹ Vorige] [Pagina 2/3] [Volgende ›]',
                '[Hoofdmenu]',
            ].join('\n'),
        );
    });
});

describe('pages', () => {
    const items = Array.from({ length: 17 }, (_, place) => place);

    it.each([
        [1, 1, 8],
        [3, 3, 1],
        [9, 3, 1],
        [0, 1, 8],
    ])('page %i shows page %i with %i items', (wanted, page, count) => {
        const shown = pageOf(items, wanted);
        expect(shown).toMatchObject({ page, total: 3 });
        expect(shown.items).toHaveLength(count);
    });

    it('has one page for nothing', () => {
        expect(pageOf([], 1)).toEqual({ items: [], page: 1, total: 1 });
    });
});
