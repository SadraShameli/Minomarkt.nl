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

    it.each([
        ['on', -0.3, 0.7, false],
        ['back', 0.3, -0.7, true],
    ])('going %s the old one fades in place above the new one', (...given) => {
        const [, old, fresh, isBack] = given;
        const left = pilePlace(old, isBack);
        const coming = pilePlace(fresh, isBack);
        expect(left.pose).toBe(0);
        expect(left.shown).toBeLessThan(1);
        expect(coming).toMatchObject({ pose: 0.7, shown: 1 });
        expect(left.height).toBeGreaterThan(coming.height);
    });

    it('ends going back with the pile of a dish at rest', () => {
        expect(pilePlace(0.999, true).shown).toBeCloseTo(1);
        expect(pilePlace(-0.001, true).pose).toBeCloseTo(0);
        expect(pilePlace(1, true)).toEqual(pilePlace(1, false));
    });
});
