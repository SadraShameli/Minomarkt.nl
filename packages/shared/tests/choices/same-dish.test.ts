import {
    answerMarks,
    hasSameAnswers,
    isSameOrderedDish,
} from '@minomarkt/shared/choices/same-dish';
import { describe, expect, it } from 'vitest';

const GARLIC = { choiceId: 'garlic', groupId: 'sauce' };
const LARGE = { choiceId: 'large', groupId: 'size' };

describe('two ordered dishes', () => {
    it('are the same in every order of their choices', () => {
        expect(hasSameAnswers([GARLIC, LARGE], [LARGE, GARLIC])).toBe(true);
        expect(answerMarks([LARGE, GARLIC])).toEqual([
            'sauce:garlic',
            'size:large',
        ]);
    });

    it('differ by a choice, by its group and by the dish', () => {
        const kapsalon = { choices: [GARLIC], dishId: 'kapsalon' };
        expect(
            isSameOrderedDish(kapsalon, { ...kapsalon, choices: [LARGE] }),
        ).toBe(false);
        expect(
            isSameOrderedDish(kapsalon, {
                ...kapsalon,
                choices: [{ ...GARLIC, groupId: 'second-sauce' }],
            }),
        ).toBe(false);
        expect(isSameOrderedDish(kapsalon, { ...kapsalon, dishId: 'soup' })).toBe(
            false,
        );
    });
});
