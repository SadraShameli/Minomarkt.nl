import { describe, expect, it } from 'vitest';

import {
    dishAfterScroll,
    dishAt,
    nameInLines,
    scrollToDish,
    scrollToStart,
} from '~/views/home/dishes/dish-steps';

const STEP = 100;

function runway(distance: number, count = 6) {
    return { count, distance, height: (count - 0.5) * STEP };
}

describe('the dish of a scroll place', () => {
    it.each([
        [-300, 0],
        [0, 0],
        [49, 0],
        [51, 1],
        [500, 5],
        [549, 5],
        [5000, 5],
    ])('at %i is dish %i', (distance, dish) => {
        expect(dishAt(runway(distance))).toBe(dish);
    });

    it('counts another number of dishes', () => {
        expect(dishAt(runway(200, 3))).toBe(2);
        expect(dishAt(runway(900, 3))).toBe(2);
        expect(dishAt(runway(0, 1))).toBe(0);
    });

    it('stays where it was without a runway', () => {
        expect(dishAt({ count: 6, distance: 0, height: 0 }, 3)).toBe(3);
    });
});

describe('scrolling along the dishes', () => {
    it('changes just after half a step, so it does not go back and forth', () => {
        expect(dishAfterScroll(runway(154), 1)).toBe(1);
        expect(dishAfterScroll(runway(156), 1)).toBe(2);
        expect(dishAfterScroll(runway(146), 2)).toBe(2);
        expect(dishAfterScroll(runway(144), 2)).toBe(1);
    });

    it('skips dishes after a long scroll', () => {
        expect(dishAfterScroll(runway(410), 0)).toBe(4);
    });

    it('brings the page to the chosen dish', () => {
        expect(scrollToDish(runway(0), 3)).toBe(300);
        expect(scrollToDish(runway(420), 1)).toBe(-320);
    });

    it('leaves the page alone before and after the dishes', () => {
        expect(scrollToDish(runway(-10), 3)).toBe(0);
        expect(scrollToDish(runway(550), 3)).toBe(0);
    });

    it('starts another category at its first dish', () => {
        expect(scrollToStart(runway(420), 250)).toBe(-420);
    });

    it('keeps the place below the dishes when their number changes', () => {
        expect(scrollToStart(runway(600), 250)).toBe(-300);
    });
});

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
