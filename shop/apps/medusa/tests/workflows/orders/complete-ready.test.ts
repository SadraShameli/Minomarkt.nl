import { describe, expect, it } from 'vitest';

import { linesToFulfil } from '../../../src/workflows/orders/complete-ready.ts';

function item(id: string, quantity: number, fulfilled: number) {
    return { id, quantity, detail: { fulfilled_quantity: fulfilled } };
}

describe('linesToFulfil', () => {
    it('takes every line, also the deposit', () => {
        expect(
            linesToFulfil([item('soup', 2, 0), item('deposit', 1, 0)]),
        ).toEqual([
            { id: 'soup', quantity: 2 },
            { id: 'deposit', quantity: 1 },
        ]);
    });

    it('uses a fulfilment that exists already', () => {
        expect(
            linesToFulfil([item('soup', 2, 2), item('deposit', 1, 1)]),
        ).toEqual([]);
    });

    it('leaves out a line without pieces', () => {
        expect(linesToFulfil([item('removed', 0, 0)])).toEqual([]);
    });
});
