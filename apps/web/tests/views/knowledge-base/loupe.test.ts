import { describe, expect, it } from 'vitest';

import { driftAt, glassUnder } from '~/views/knowledge-base/loupe';

describe('the loupe', () => {
    it('comes to rest at one place', () => {
        expect(driftAt(1)).toEqual({ x: 85, y: -95 });
    });

    it('stays over the dish and leaves the title alone', () => {
        expect(glassUnder({ x: 156, y: 286 })).toEqual({ x: 0, y: 0 });
        expect(glassUnder({ x: 900, y: 900 })).toEqual({ x: 200, y: 60 });
        expect(glassUnder({ x: 0, y: -900 })).toEqual({ x: -40, y: -200 });
        expect(glassUnder({ x: -30, y: 200 })).toBeNull();
    });
});
