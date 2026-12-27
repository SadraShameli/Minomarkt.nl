import { describe, expect, it } from 'vitest';

import { dishText, textFactsOf } from '~/workflows/menu/dish-text';

const PIZZA = {
    description: '',
    ingredients: ['Kaas', 'ui'],
    name: 'Pizza',
    shortText: '',
};

describe('the text of a dish', () => {
    it.each([
        ['the short text', ' Met saus. ', ['kaas'], 'Met saus.'],
        ['the ingredients', '', ['Kaas', 'ui'], 'Kaas, ui'],
        ['nothing when the name has them all', '', ['kaas'], ''],
        ['nothing without ingredients', '', [], ''],
    ])('gives %s', (_, shortText, ingredients, expected) => {
        expect(dishText({ ingredients, name: 'Pizza Kaas', shortText })).toBe(
            expected,
        );
    });
});

describe('what the Dutch texts of a dish are', () => {
    it.each([
        ['made of the ingredients', {}, true, true],
        ['a sentence of them', { shortText: 'Kaas en ui.' }, false, true],
        ['the same list as short text', { shortText: 'Kaas, ui' }, true, true],
        ['another description', { description: 'Van de grill.' }, true, false],
        ['without ingredients', { ingredients: [] }, false, false],
    ])('%s', (_, values, isText, isDescription) => {
        expect(textFactsOf({ ...PIZZA, ...values })).toEqual({
            description_is_ingredients: isDescription,
            text_is_ingredients: isText,
        });
    });
});
