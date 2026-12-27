import { describe, expect, it } from 'vitest';

import { DrawingName, DRAWINGS } from '~/components/drawings';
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

    it('offers only drawings that move', () => {
        for (const name of Object.values(DrawingName)) {
            if (valuesOf(PART_DRAWING_OPTIONS).includes(name)) {
                expect(DRAWINGS[name].movement).not.toBeNull();
            }
        }
    });
});
