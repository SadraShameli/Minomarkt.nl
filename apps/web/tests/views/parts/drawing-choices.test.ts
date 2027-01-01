import { describe, expect, it } from 'vitest';

import {
    FACT_DRAWING_OPTIONS,
    PART_DRAWING_OPTIONS,
} from '~/views/parts/drawing-choices';

function valuesOf(options: typeof PART_DRAWING_OPTIONS) {
    return options.map((option) =>
        typeof option === 'string' ? option : option.value,
    );
}

describe('the drawings of a block', () => {
    it('are all there for the owner to choose', () => {
        expect(valuesOf(PART_DRAWING_OPTIONS)).toHaveLength(11);
        expect(valuesOf(FACT_DRAWING_OPTIONS)).toHaveLength(7);
    });
});
