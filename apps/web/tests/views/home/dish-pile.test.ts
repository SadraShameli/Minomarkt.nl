import { describe, expect, it } from 'vitest';

import { pilePlace, playedBackwards } from '~/views/home/dishes/dish-pile';

const LEFT_OF_ROAD = 0.1;

function onAt(time: number): number {
    return 1 - LEFT_OF_ROAD ** time;
}

function backAt(time: number): number {
    return 2 - onAt(time);
}

describe('the pile of dishes', () => {
    it('shows the chosen dish whole, with the next ones below it', () => {
        const [chosen, next, last] = [0, 1, 2].map(pilePlace);
        expect(chosen).toMatchObject({ pose: 0, shown: 1 });
        expect(next).toMatchObject({ pose: 1, shown: 1 });
        expect(chosen?.height).toBeGreaterThan(next?.height ?? 0);
        expect(next?.height).toBeGreaterThan(last?.height ?? 0);
    });

    it('fades the dish that is left in its place, above the next one', () => {
        const left = pilePlace(-0.3);
        const coming = pilePlace(0.7);
        expect(left.pose).toBe(0);
        expect(left.shown).toBeLessThan(1);
        expect(left.height).toBeGreaterThan(coming.height);
        expect(coming).toMatchObject({ pose: 0.7, shown: 1 });
    });
});

describe('going back', () => {
    it.each([0.1, 0.25, 0.5, 0.75, 0.9])(
        'is going on, played backwards, at %d of the time',
        (time) => {
            expect(playedBackwards(backAt(time)) - 1).toBeCloseTo(
                onAt(1 - time),
                1,
            );
        },
    );

    it('starts and ends where the dishes lie at rest', () => {
        expect(playedBackwards(1.9999)).toBeCloseTo(2, 3);
        expect(playedBackwards(1.01)).toBeCloseTo(1);
        expect(playedBackwards(1)).toBeCloseTo(1);
    });
});
