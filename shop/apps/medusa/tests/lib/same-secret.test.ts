import { describe, expect, it } from 'vitest';

import { isSameSecret } from '../../src/lib/same-secret.ts';

describe('isSameSecret', () => {
    it('accepts only the secret itself', () => {
        expect(isSameSecret('invented-secret', 'invented-secret')).toBe(true);
        expect(isSameSecret('invented-secreT', 'invented-secret')).toBe(false);
        expect(isSameSecret('invented', 'invented-secret')).toBe(false);
    });

    it.each([
        [undefined, null],
        ['', ''],
        [undefined, 'invented-secret'],
        ['invented-secret', null],
    ])('never accepts %s for %s', (given, expected) => {
        expect(isSameSecret(given, expected)).toBe(false);
    });
});
