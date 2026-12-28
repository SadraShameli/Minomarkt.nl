import { describe, expect, it } from 'vitest';

import {
    beatsOf,
    EntranceEffect,
    ENTRANCES,
    waitOfBeat,
} from '~/components/motion/effects';

const TIMES_AND_STEPS = {
    card: [850, 110],
    contents: [500, 0],
    dish: [420, 35],
    drawing: [0, 0],
    fold: [480, 40],
    form: [750, 80],
    pop: [600, 90],
    rise: [750, 80],
    row: [250, 130],
    slide: [420, 35],
    table: [600, 80],
    tile: [900, 80],
    title: [900, 80],
} as const;

describe('ENTRANCES', () => {
    it.each(Object.values(EntranceEffect))(
        'gives %s its time and step',
        (effect) => {
            const { step, time } = ENTRANCES[effect];
            expect([time, step]).toEqual(TIMES_AND_STEPS[effect]);
        },
    );
});

describe('beatsOf', () => {
    it('counts the first screen in beats of 40 milliseconds', () => {
        const beats = beatsOf(['title', 'rise', 'card', 'card', 'pop']);
        expect(beats).toEqual([0, 2, 4, 7, 10]);
        expect(beats.map(waitOfBeat)).toEqual([0, 80, 160, 280, 400]);
    });

    it('never goes past the last beat', () => {
        const beats = beatsOf(Array.from({ length: 20 }, () => 'card'));
        expect(beats.at(-1)).toBe(24);
    });

    it('gives nothing without parts', () => {
        expect(beatsOf([])).toEqual([]);
    });
});
