import { describe, expect, it } from 'vitest';

import { extraAmountText } from '~/lib/extra-amount';
import { inSentence } from '~/lib/in-sentence';
import { nameList } from '~/lib/name-list';

describe('words of the shop in a sentence', () => {
    it('have small letters in Dutch only', () => {
        expect(inSentence('Gluten en Melk', 'nl')).toBe('gluten en melk');
        expect(inSentence('Gluten und Milch', 'de')).toBe('Gluten und Milch');
        expect(inSentence('Isırgan', 'tr')).toBe('Isırgan');
    });

    it('stand behind each other with the comma of the language', () => {
        expect(nameList(['Kaas', 'Ui'], 'nl')).toBe('Kaas, Ui');
        expect(nameList(['جبن', 'بصل'], 'ar')).toBe('جبن، بصل');
        expect(nameList(['پنیر', 'پیاز'], 'fa')).toBe('پنیر، پیاز');
    });
});

describe('the price of an extra', () => {
    it('keeps the plus in front, also from right to left', () => {
        expect(extraAmountText(150, 'nl')).toBe('+€1,50');
        expect(extraAmountText(150, 'ar')).toMatch(/^\u2066\+.+\u2069$/u);
    });
});
