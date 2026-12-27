import { describe, expect, it } from 'vitest';

import { phoneText } from '~/lib/phone-text';

describe('phoneText', () => {
    it.each([
        ['0200001234', '020 000 1234'],
        ['+31200001234', '020 000 1234'],
        ['+31 20 000 12 34', '020 000 1234'],
        ['06-00000012', '06 0000 0012'],
        ['+31600000012', '06 0000 0012'],
        ['+3220000000', '+3220000000'],
        ['', ''],
    ])('shows "%s" as "%s"', (typed, shown) => {
        expect(phoneText(typed)).toBe(shown);
    });
});
