import { describe, expect, it } from 'vitest';

import { pilePlace } from '~/views/home/dishes/dish-pile';

describe('the pile of dishes', () => {
    it('shows the chosen dish whole, with the next ones below it', () => {
        const [chosen, next, last] = [0, 1, 2].map((away) =>
            pilePlace(away, false),
        );
        expect(chosen).toMatchObject({ pose: 0, shown: 1 });
        expect(next).toMatchObject({ pose: 1, shown: 1 });
        expect(chosen?.height).toBeGreaterThan(next?.height ?? 0);
        expect(next?.height).toBeGreaterThan(last?.height ?? 0);
    });

    it('fades the dish that is left in its place, above the next one', () => {
        const left = pilePlace(-0.3, false);
        const coming = pilePlace(0.7, false);
        expect(left.pose).toBe(0);
        expect(left.shown).toBeLessThan(1);
        expect(left.height).toBeGreaterThan(coming.height);
        expect(coming).toMatchObject({ pose: 0.7, shown: 1 });
    });
});

describe('going back', () => {
    it.each([0, 0.1, 0.25, 0.5, 0.75, 1])(
        'is the opposite of going on after %d of the road',
        (walked) => {
            const left = pilePlace(-walked, false);
            const coming = pilePlace(1 - walked, false);
            const back = pilePlace(walked - 1, true);
            const under = pilePlace(walked, true);
            expect(back.shown).toBeCloseTo(1 - left.shown);
            expect(under.pose).toBeCloseTo(1 - coming.pose);
        },
    );
});
