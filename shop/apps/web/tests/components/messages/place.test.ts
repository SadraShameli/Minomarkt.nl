import { describe, expect, it } from 'vitest';

import { floorClearOf } from '~/components/messages/place';

const SCREEN = 800;
const REST = 16;

function box(top: number, bottom: number) {
    return { bottom, left: 0, right: 390, top };
}

describe('floorClearOf', () => {
    it('stands on its own edge when nothing is in the way', () => {
        expect(floorClearOf([], REST, 80, SCREEN)).toBe(REST);
        expect(floorClearOf([box(100, 200)], REST, 80, SCREEN)).toBe(REST);
    });

    it('stands above a bar', () => {
        expect(floorClearOf([box(720, 784)], REST, 80, SCREEN)).toBe(92);
    });

    it('goes on above a field right over the bar', () => {
        expect(
            floorClearOf([box(620, 680), box(720, 784)], REST, 80, SCREEN),
        ).toBe(192);
    });
});
