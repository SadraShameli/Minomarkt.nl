import { describe, expect, it } from 'vitest';

import { pixelsOf } from '~/lib/pixels-of';

describe('pixelsOf', () => {
    it.each([
        ['12px', 12],
        ['1.5px', 1.5],
        ['-4px', -4],
        ['0px', 0],
        ['', 0],
    ])('reads %j as %d', (length, pixels) => {
        expect(pixelsOf(length)).toBe(pixels);
    });

    it('gives no number for a length without pixels', () => {
        expect(pixelsOf('auto')).toBeNaN();
    });
});
