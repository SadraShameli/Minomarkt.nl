import { describe, expect, it } from 'vitest';

import { changedFields } from '../../../src/workflows/catalogue/read-version.ts';
import {
    type DishChoiceRow,
    putChoicesBack,
} from '../../../src/workflows/catalogue/write-dish-choices.ts';
import { dish } from './examples.ts';

const row: DishChoiceRow = {
    available: null,
    choice_id: 'choice_1',
    label: null,
    off_by: null,
    off_until: null,
    price_cents: null,
    variant_id: null,
};

describe('changedFields', () => {
    it('names every field that differs, also in the details', () => {
        expect(
            changedFields(dish, {
                ...dish,
                details: dish.details && { ...dish.details, hidden: true },
                title: 'Anders',
            }),
        ).toEqual(['title', 'details.hidden']);
    });

    it('names nothing for the same content', () => {
        expect(changedFields(dish, structuredClone(dish))).toEqual([]);
    });
});

describe('putChoicesBack', () => {
    const earlier = {
        choice_id: 'choice_1',
        label: 'Eigen naam',
        price_cents: 60,
        variant_id: 'variant_old',
    };

    it('restores name and price, and keeps what is off and the stock', () => {
        const stored = { ...row, available: false, variant_id: 'variant_now' };
        expect(putChoicesBack([earlier], [stored])).toEqual([
            { ...stored, label: 'Eigen naam', price_cents: 60 },
        ]);
    });

    it('never brings an old variant back', () => {
        expect(putChoicesBack([earlier], [])).toEqual([
            { ...row, label: 'Eigen naam', price_cents: 60 },
        ]);
    });

    it('drops a later price, unless the choice is off', () => {
        const later = { ...row, price_cents: 90 };
        expect(putChoicesBack([], [later])).toEqual([]);
        expect(putChoicesBack([], [{ ...later, available: false }])).toEqual([
            { ...row, available: false },
        ]);
    });
});
