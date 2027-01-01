import { describe, expect, it, vi } from 'vitest';

import { shownLengths } from '~/components/page/shown-lengths';

const seen = vi.fn<(what: string) => void>();

function paper(text: string, room: number) {
    let written = '';
    return {
        fits: () => {
            seen('read');
            return written.length <= room;
        },
        text,
        write: (shown: string) => {
            seen('write');
            written = shown;
        },
    };
}

function shorten(text: string, room: number): string {
    const [length] = shownLengths([paper(text, room)]);
    return text.slice(0, length);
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

    it('is measured together with all others, writing before reading', () => {
        seen.mockClear();
        const texts = [
            ['Gegrilde kip met knoflooksaus', 18],
            ['Tomaat, kaas en ham', 40],
            ['Tomaat, kaas, ham, verse champignons', 28],
        ] as const;
        const lengths = shownLengths(
            texts.map(([text, room]) => paper(text, room)),
        );
        expect(lengths).toEqual(
            texts.map(([text, room]) => shorten(text, room).length),
        );
        const rounds = seen.mock.calls.slice(0, 6).flat();
        expect(rounds).toEqual([
            'write',
            'write',
            'write',
            'read',
            'read',
            'read',
        ]);
    });
});
