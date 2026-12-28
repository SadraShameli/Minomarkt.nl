import { describe, expect, it } from 'vitest';

import { nameInLines } from '~/views/home/dishes/dish-steps';

describe('the name of a dish in lines', () => {
    it.each([
        ['Kapsalon', ['Kapsalon'], 13],
        ['Mino burger speciaal', ['Mino burger', 'speciaal'], 13],
        [
            'Turkse pizza met kip en salade',
            ['Turkse pizza met', 'kip en salade'],
            16,
        ],
    ])('gives %s at most two lines', (name, lines, longest) => {
        expect(nameInLines(name)).toEqual({ lines, longest });
    });
});
