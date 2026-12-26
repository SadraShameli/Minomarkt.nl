import { describe, expect, it } from 'vitest';

import { phoneInGroups } from '~/components/page/contact-details';

describe('phoneInGroups', () => {
    it('writes a number in groups of 3, 3 and 4', () => {
        const groups = '020\u00A0123\u00A04567';
        expect(phoneInGroups('0201234567')).toBe(groups);
        expect(phoneInGroups('+31201234567')).toBe(groups);
    });

    it('leaves an unknown number alone', () => {
        expect(phoneInGroups('+3220000000')).toBe('+3220000000');
    });
});
