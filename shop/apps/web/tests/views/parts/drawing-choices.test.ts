import { describe, expect, it } from 'vitest';

import { DrawingName, DRAWINGS } from '~/components/drawings';
import {
    drawingOfOldIcon,
    FACT_DRAWING_OPTIONS,
    PART_DRAWING_OPTIONS,
} from '~/views/parts/drawing-choices';

const EVERYWHERE = [
    ['briefcase', DrawingName.Gathering],
    ['cart', DrawingName.Groceries],
    ['clock', DrawingName.Grill],
    ['leaf', DrawingName.Butcher],
    ['star', DrawingName.Birthday],
    ['truck', DrawingName.Parcel],
] as const;

function valuesOf(options: typeof PART_DRAWING_OPTIONS) {
    return options.map((option) =>
        typeof option === 'string' ? option : option.value,
    );
}

describe('the drawings of a block', () => {
    it.each(EVERYWHERE)('gives the old icon %s its drawing', (icon, name) => {
        expect(drawingOfOldIcon(icon, false)).toBe(name);
        expect(drawingOfOldIcon(icon, true)).toBe(name);
    });

    it.each([
        ['map-pin', null, DrawingName.Bag],
        ['info', null, DrawingName.Wheat],
        ['user', DrawingName.Dinner, DrawingName.Cloche],
        ['heart', null, null],
        ['', null, null],
    ])('knows the menu page for %j', (icon, elsewhere, onMenu) => {
        expect(drawingOfOldIcon(icon, false)).toBe(elsewhere);
        expect(drawingOfOldIcon(icon, true)).toBe(onMenu);
    });

    it('lets the owner choose every drawing an old icon becomes', () => {
        const choices = valuesOf(PART_DRAWING_OPTIONS);
        for (const [, name] of EVERYWHERE) {
            expect(choices).toContain(name);
        }
        expect(choices).toHaveLength(10);
        expect(FACT_DRAWING_OPTIONS).toHaveLength(7);
    });

    it('offers only drawings that move', () => {
        for (const name of Object.values(DrawingName)) {
            if (valuesOf(PART_DRAWING_OPTIONS).includes(name)) {
                expect(DRAWINGS[name].movement).not.toBeNull();
            }
        }
    });
});
