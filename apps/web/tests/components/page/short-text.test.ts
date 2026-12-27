import { describe, expect, it } from 'vitest';

import { shownLength } from '~/components/page/short-text';

function shorten(text: string, room: number): string {
    return text.slice(
        0,
        shownLength(text, (shown) => shown.length <= room),
    );
}

describe('a text that is cut', () => {
    it.each([
        ['Grilled chicken with garlic sauce', 'Grilled chicken'],
        ['Gegrilltes Huhn mit Knoblauchsoße', 'Gegrilltes Huhn'],
        ['دجاج مشوي مع صلصة الثوم', 'دجاج مشوي'],
        ['Grillowany kurczak z sosem czosnkowym', 'Grillowany kurczak'],
        ['Курка на грилі з часниковим соусом', 'Курка на грилі'],
    ])('never ends "%s" with a loose word', (text, shown) => {
        const { length } = `${shown} xxxxx`;
        expect(shorten(text, length)).toBe(shown);
    });

    it('stays whole when it fits', () => {
        const text = 'Tomaat, kaas en ham';
        expect(shorten(text, text.length)).toBe(text);
    });

    it('ends after a whole ingredient', () => {
        expect(shorten('Tomaat, kaas, ham, verse champignons', 28)).toBe(
            'Tomaat, kaas, ham',
        );
    });

    it('ends at a word when too little of the ingredients is left', () => {
        expect(
            shorten('Kip, gegrild boven open vuur en langzaam gegaard', 34),
        ).toBe('Kip, gegrild boven open vuur');
    });

    it('never ends with a loose word', () => {
        expect(shorten('Gegrilde kip met knoflooksaus', 18)).toBe(
            'Gegrilde kip',
        );
    });

    it('keeps one word when nothing fits', () => {
        expect(shorten('Knoflooksaus erbij', 3)).toBe('Knoflooksaus');
    });
});
