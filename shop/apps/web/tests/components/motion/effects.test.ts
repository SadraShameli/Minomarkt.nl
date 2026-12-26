import { describe, expect, it } from 'vitest';

import {
    beatsOf,
    EntranceEffect,
    ENTRANCES,
    waitOfBeat,
} from '~/components/motion/effects';

const TIMES_AND_STEPS = {
    card: [850, 110],
    choice: [420, 50],
    contents: [500, 0],
    dish: [420, 35],
    drawing: [0, 0],
    fold: [480, 40],
    form: [750, 80],
    heading: [900, 40],
    item: [420, 35],
    lead: [750, 40],
    map: [1000, 110],
    pop: [600, 90],
    rise: [750, 80],
    row: [750, 130],
    table: [600, 80],
    text: [420, 30],
    title: [900, 80],
    topic: [420, 30],
    unroll: [420, 80],
} as const;

describe('ENTRANCES', () => {
    it.each(Object.values(EntranceEffect))(
        'gives %s its time and step',
        (effect) => {
            const { step, time } = ENTRANCES[effect];
            expect([time, step]).toEqual(TIMES_AND_STEPS[effect]);
        },
    );

    it('lets only a contents list and a drawing start without waiting', () => {
        const immediate = Object.values(EntranceEffect).filter(
            (effect) => ENTRANCES[effect].isImmediate,
        );
        expect(immediate).toEqual(['contents', 'drawing']);
    });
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
