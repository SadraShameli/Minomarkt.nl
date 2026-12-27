import { describe, expect, it } from 'vitest';

import { idsOf } from '~/lib/ids-of';

describe('the ids of read rows', () => {
    it('keeps their order', () => {
        expect(
            idsOf([{ id: 'order_2' }, { id: 'order_1', name: 'x' }]),
        ).toEqual(['order_2', 'order_1']);
    });

    it('stops at a row without an id', () => {
        expect(() => idsOf([{ name: 'x' }])).toThrow();
    });
});
