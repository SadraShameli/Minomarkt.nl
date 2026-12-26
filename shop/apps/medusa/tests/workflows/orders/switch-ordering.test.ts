import { describe, expect, it } from 'vitest';

import { switchedContent } from '../../../src/workflows/orders/switch-ordering.ts';

const REOPENS_AT = '2027-01-09T11:00:00.000Z';
const OFF = { enabled: false, reopensAt: REOPENS_AT };
const ON = { enabled: true, reopensAt: null };

describe('switchedContent', () => {
    it('stops a shop that never saved the setting', () => {
        expect(switchedContent({}, OFF)).toEqual(OFF);
    });

    it('empties the moment of reopening and keeps the rest', () => {
        expect(switchedContent({ ...OFF, maxItems: 40 }, ON)).toEqual({
            ...ON,
            maxItems: 40,
        });
    });

    it.each([
        ['off', OFF, { enabled: false, reopensAt: null }],
        ['on', {}, ON],
    ])('changes nothing when ordering is %s already', (_, stored, wanted) => {
        expect(switchedContent(stored, wanted)).toBe(stored);
    });
});
