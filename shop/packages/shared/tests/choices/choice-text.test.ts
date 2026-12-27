import { describe, expect, it } from 'vitest';

import { choiceText } from '@minomarkt/shared/choices/choice-text';

describe('choiceText', () => {
    it('writes an answer alone', () => {
        expect(choiceText({ groupTitle: 'Saus', label: 'Knoflooksaus' })).toBe(
            'Knoflooksaus',
        );
    });

    it.each([
        ['Geen', 'Saus: geen'],
        ['Ja', 'Saus: ja'],
        ['Nee', 'Saus: nee'],
        [' GEEN ', 'Saus: geen'],
    ])('puts the name of the group in front of "%s"', (label, text) => {
        expect(choiceText({ groupTitle: 'Saus', label })).toBe(text);
    });

    it('leaves an answer alone that only starts with such a word', () => {
        expect(choiceText({ groupTitle: 'Saus', label: 'Geen ui' })).toBe(
            'Geen ui',
        );
    });
});
