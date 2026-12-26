import { describe, expect, it } from 'vitest';

import {
    dishLabelOf,
    labelOf,
} from '../../../src/workflows/google/menu-labels.ts';
import { readMenuFault } from '../../../src/workflows/google/menu-fault.ts';

const LONG = 'pizza '.repeat(200);

describe('names and texts on the Google menu', () => {
    it('are plain and within the lengths of Google', () => {
        const label = labelOf(` ${LONG}`, `kaas\n\n ${LONG}`);
        expect(label.displayName.length).toBeLessThanOrEqual(140);
        expect(label.description.length).toBeLessThanOrEqual(1000);
        expect(label.description).toMatch(/^kaas pizza /);
        expect(label.languageCode).toBe('nl');
    });

    it('cut the name and never the choice', () => {
        const { displayName } = dishLabelOf(
            { id: 'dish', name: 'a'.repeat(200) },
            '26 cm',
        );
        expect(displayName).toHaveLength(140);
        expect(displayName.endsWith('a (26 cm)')).toBe(true);
    });

    it('refuse a choice without room for a name', () => {
        const dish = { id: 'dish', name: 'Pizza' };
        try {
            dishLabelOf(dish, 'b'.repeat(140));
            expect.unreachable();
        } catch (error) {
            expect(readMenuFault(error)).toMatchObject({
                dish,
                fault: 'choices_too_long',
            });
        }
    });
});
