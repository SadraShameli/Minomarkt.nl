import { describe, expect, it } from 'vitest';

import { findNumber, formatCount } from '~/components/motion/count-up';

function countHalfway(text: string): string | null {
    const counted = findNumber(text);

    return counted && formatCount(counted, 0.5);
}

describe('findNumber', () => {
    it('keeps the text around the number', () => {
        expect(findNumber('Je hebt 12 bestellingen')).toEqual({
            after: ' bestellingen',
            before: 'Je hebt ',
            end: 12,
            number: '12',
        });
    });

    it('reads Dutch thousands', () => {
        expect(findNumber('1.234.567 punten')?.end).toBe(1_234_567);
    });

    it('does not count zero or a text without a number', () => {
        expect(findNumber('0 punten')).toBeNull();
        expect(findNumber('Geen punten')).toBeNull();
    });
});

describe('formatCount', () => {
    it('writes thousands as the end number does', () => {
        expect(countHalfway('3.000 punten')).toBe('1.500');
        expect(countHalfway('3000 punten')).toBe('1500');
    });

    it('starts at zero and ends at the number itself', () => {
        const counted = findNumber('1.250');
        expect(counted && formatCount(counted, 0)).toBe('0');
        expect(counted && formatCount(counted, 1)).toBe('1.250');
    });
});
