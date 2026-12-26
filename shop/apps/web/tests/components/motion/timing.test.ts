import { describe, expect, it } from 'vitest';

import {
    LONGEST_WAIT,
    type Turn,
    waitsOf,
} from '~/components/motion/timing';

function turn(step: number, isImmediate = false): Turn {
    return { isImmediate, step };
}

describe('waitsOf', () => {
    it('lets each part wait for the steps before it', () => {
        expect(waitsOf([turn(110), turn(40), turn(80)], 0)).toEqual([
            0, 110, 150,
        ]);
    });

    it('starts after the first wait', () => {
        expect(waitsOf([turn(80), turn(80)], 300)).toEqual([300, 380]);
    });

    it('starts at once when the first wait is over', () => {
        expect(waitsOf([turn(80), turn(80)], -500)).toEqual([0, 80]);
    });

    it('lets an immediate part start without waiting', () => {
        expect(waitsOf([turn(80), turn(0, true), turn(80)], 200)).toEqual([
            200, 0, 280,
        ]);
    });

    it('never lets a part wait longer than the longest wait', () => {
        const waits = waitsOf(
            Array.from({ length: 20 }, () => turn(110)),
            0,
        );
        expect(waits[12]).toBe(1320);
        expect(waits.slice(13)).toEqual(
            Array.from({ length: 7 }, () => LONGEST_WAIT),
        );
        expect(waitsOf([turn(80)], 5000)).toEqual([LONGEST_WAIT]);
    });

    it('gives nothing without parts', () => {
        expect(waitsOf([], 100)).toEqual([]);
    });
});
