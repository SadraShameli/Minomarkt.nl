import { describe, expect, it } from 'vitest';

import { textOrNull } from '~/lib/text-or-null';

describe('a text or nothing', () => {
    it.each([
        ['Noor', 'Noor'],
        [' ', ' '],
        ['', null],
        [null, null],
        [undefined, null],
    ])('makes of %j %j', (text, answer) => {
        expect(textOrNull(text)).toBe(answer);
    });
});
