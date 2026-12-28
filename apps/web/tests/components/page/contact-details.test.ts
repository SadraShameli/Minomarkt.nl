import { describe, expect, it } from 'vitest';

import { phoneInGroups } from '~/components/page/contact-details';

describe('phoneInGroups', () => {
    it('writes a number in groups of 3, 3 and 4', () => {
        const groups = '020\u00A0000\u00A01234';
        expect(phoneInGroups('0200001234')).toBe(groups);
        expect(phoneInGroups('+31200001234')).toBe(groups);
    });

    it('writes a mobile number in groups of 2, 4 and 4', () => {
        const groups = '06\u00A00000\u00A00012';
        expect(phoneInGroups('0600000012')).toBe(groups);
        expect(phoneInGroups('+31600000012')).toBe(groups);
    });

    it('leaves an unknown number alone', () => {
        expect(phoneInGroups('+3220000000')).toBe('+3220000000');
    });
});
