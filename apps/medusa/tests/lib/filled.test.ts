import { describe, expect, it } from 'vitest';

import { filled } from '~/lib/filled';

describe('a value that has to be there', () => {
    it('is given back, also when it is empty', () => {
        expect(filled('')).toBe('');
        expect(filled(0)).toBe(0);
    });

    it('stops when it is missing', () => {
        expect(() => filled(null)).toThrow();
    });
});
