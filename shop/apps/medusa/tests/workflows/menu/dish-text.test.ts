import { expect, it } from 'vitest';

import { dishText } from '../../../src/workflows/menu/dish-text.ts';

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
