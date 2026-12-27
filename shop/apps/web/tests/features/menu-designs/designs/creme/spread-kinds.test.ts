import { describe, expect, it } from 'vitest';

import {
    rowsOfKind,
    spreadKinds,
} from '~/features/menu-designs/designs/creme/spread-kinds';

import { sampleItem } from '@minomarkt/web/tests/features/menu-designs/menu/sample-item';

describe('the kinds of pizza', () => {
    it('are spread over the columns, in the order of the owner', () => {
        const kinds = [
            { id: 'a', rows: 3 },
            { id: 'b', rows: 8 },
            { id: 'c', rows: 4 },
            { id: 'd', rows: 0 },
        ];
        expect(spreadKinds(kinds, 2)).toEqual([['b'], ['a', 'c']]);
    });

    it('leave no empty column', () => {
        expect(spreadKinds([{ id: 'a', rows: 3 }], 3)).toEqual([['a']]);
    });

    it('need more room with a longer text', () => {
        const short = rowsOfKind([sampleItem('a')]);
        const long = rowsOfKind([
            sampleItem('a', { description: 'x'.repeat(69) }),
        ]);
        expect(short).toBeCloseTo(2.6);
        expect(long).toBeCloseTo(4.2);
        expect(rowsOfKind([])).toBe(0);
    });
});
