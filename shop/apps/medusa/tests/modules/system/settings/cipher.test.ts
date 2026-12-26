import { describe, expect, it } from 'vitest';

import {
    decryptText,
    encryptText,
} from '../../../../src/modules/system/settings/cipher.ts';

const MAIN_KEY = 'invented-main-key-with-enough-characters';
const OTHER_KEY = 'another-main-key-with-enough-characters';
const VALUE = 'invented_key_1234';

const OTHER_MAIN_KEY = 'The value was encrypted with another SETTINGS_KEY';
const WRONG_FORM = 'The encrypted value has a wrong form';
const CHANGED = 'The encrypted value was changed';

function changePart(stored: string, index: number): string {
    return stored
        .split(':')
        .map((part, position) =>
            position === index
                ? `${part.startsWith('A') ? 'B' : 'A'}${part.slice(1)}`
                : part,
        )
        .join(':');
}

describe('encryptText and decryptText', () => {
    it.each([VALUE, '', 'crème brûlée 🍓', 'one:two\nthree', 'a'.repeat(5000)])(
        'gives back %j',
        (value) => {
            const stored = encryptText(value, MAIN_KEY);
            expect(decryptText(stored, MAIN_KEY)).toBe(value);
        },
    );

    it('never stores the value itself', () => {
        const stored = encryptText(VALUE, MAIN_KEY);
        expect(stored).not.toContain(VALUE);
        expect(stored).not.toContain(
            Buffer.from(VALUE).toString('base64url'),
        );
    });

    it('uses a new random start for the same value', () => {
        const first = encryptText(VALUE, MAIN_KEY).split(':');
        const second = encryptText(VALUE, MAIN_KEY).split(':');
        expect(first[1]).toBe(second[1]);
        expect(first[2]).not.toBe(second[2]);
        expect(first[4]).not.toBe(second[4]);
    });

    it.each([VALUE, ''])('notices another main key for %j', (value) => {
        const stored = encryptText(value, MAIN_KEY);
        expect(() => decryptText(stored, OTHER_KEY)).toThrow(OTHER_MAIN_KEY);
    });

    it.each([
        ['mark', 1, OTHER_MAIN_KEY],
        ['start', 2, CHANGED],
        ['tag', 3, CHANGED],
        ['content', 4, CHANGED],
    ])('refuses a changed letter in the %s', (_part, index, message) => {
        const stored = changePart(encryptText(VALUE, MAIN_KEY), index);
        expect(() => decryptText(stored, MAIN_KEY)).toThrow(message);
    });

    it('refuses a shortened tag', () => {
        const [version, mark, start, tag = '', content] = encryptText(
            VALUE,
            MAIN_KEY,
        ).split(':');
        const stored = [version, mark, start, tag.slice(0, 6), content];
        expect(() => decryptText(stored.join(':'), MAIN_KEY)).toThrow(
            WRONG_FORM,
        );
    });

    it('refuses content that was cut off', () => {
        const stored = encryptText(VALUE, MAIN_KEY).slice(0, -4);
        expect(() => decryptText(stored, MAIN_KEY)).toThrow(CHANGED);
    });

    it.each(['', VALUE, 'v1::::', 'v2:a:b:c:d'])('refuses %j', (stored) => {
        expect(() => decryptText(stored, MAIN_KEY)).toThrow(WRONG_FORM);
    });
});
