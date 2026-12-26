import { describe, expect, it } from 'vitest';

import { changedIn } from '../../../../src/admin/components/catalogue/dish-widget.tsx';

describe('changedIn', () => {
    it('keeps only what was changed, also inside a group', () => {
        expect(
            changedIn(
                { details: { hidden: false, position: 3 }, status: 'draft' },
                { details: { hidden: true, position: 3 }, status: 'draft' },
            ),
        ).toEqual({ details: { hidden: true } });
    });

    it('sends a field that was emptied', () => {
        expect(
            changedIn({ product_number: 'A1' }, { product_number: null }),
        ).toEqual({ product_number: null });
    });
});
