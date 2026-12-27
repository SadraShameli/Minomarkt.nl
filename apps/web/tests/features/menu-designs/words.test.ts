import { describe, expect, it } from 'vitest';

import { countWord, withDots, word } from '~/features/menu-designs/words';

const SCREENS = { many: 'screen_many', one: 'screen_one' } as const;
const PAGES = { many: 'page_many', one: 'page_one' } as const;

describe('the words of the menu designs', () => {
    it.each([
        [word('board_theme'), 'Achtergrond'],
        [word('screen_view', 'Klassiek 1/3'), 'Bekijk Klassiek 1/3'],
        [word('card_position', 2, 7), '2 van 7'],
        [word('price_with', 'cola', '€2,00'), 'met cola + €2,00'],
        [word('halal_promise'), '100% halal'],
        [word('card_position', 2), '2 van '],
    ])('fills in %s', (text, expected) => {
        expect(text).toBe(expected);
    });

    it('knows one and more', () => {
        expect(countWord(1, SCREENS)).toBe('1 scherm');
        expect(countWord(3, SCREENS)).toBe('3 schermen');
        expect(countWord(0, PAGES)).toBe("0 pagina's");
        expect(countWord(1, PAGES)).toBe('1 pagina');
    });

    it('puts a dot between the parts that are filled', () => {
        expect(withDots(['a', '', 'b'])).toBe('a · b');
        expect(withDots(['', ''])).toBe('');
    });
});
