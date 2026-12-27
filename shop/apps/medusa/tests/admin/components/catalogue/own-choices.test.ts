import { describe, expect, it } from 'vitest';

import {
    toBody,
    toFormField,
    valuesOf,
} from '../../../../src/admin/components/catalogue/own-choices.ts';
import { DishChoicesInput } from '../../../../src/workflows/catalogue/schemas.ts';
import { CHOICES } from './sample-choices.ts';

const AS_IN_GROUP = { available: null, label: null, price_cents: null };
const VALUES = valuesOf(CHOICES);

describe('toBody', () => {
    it('leaves out a stock number that nobody changed', () => {
        const { state, ...body } = toBody(CHOICES, VALUES);

        expect(state).toBe('state_1');
        expect(body).toEqual({
            choices: ['tomato', 'pesto', 'small'].map((choice_id) => ({
                ...AS_IN_GROUP,
                choice_id,
            })),
            group_ids: ['sauce', 'size'],
        });
        expect(DishChoicesInput.safeParse(body).success).toBe(true);
    });

    it('sends another stock number, also none', () => {
        const withStock = (stock: number | null) =>
            toBody(CHOICES, {
                group_ids: ['sauce'],
                own: { sauce: { pesto: { stock } } },
            }).choices;

        expect(withStock(0)).toEqual([
            { ...AS_IN_GROUP, choice_id: 'pesto', seen_stock: 5, stock: 0 },
        ]);
        expect(withStock(null)).toEqual([
            { ...AS_IN_GROUP, choice_id: 'pesto', seen_stock: 5, stock: null },
        ]);
    });

    it('sends nothing of a group that was taken away', () => {
        expect(
            toBody(CHOICES, { ...VALUES, group_ids: ['size'] }),
        ).toMatchObject({
            choices: [{ choice_id: 'small' }],
            group_ids: ['size'],
        });
    });
});

describe('toFormField', () => {
    const body = toBody(CHOICES, VALUES);

    it('finds the answer that the shop refused', () => {
        expect(
            toFormField(
                { isEmpty: false, name: 'choices.1.label' },
                body,
                VALUES,
            ),
        ).toEqual({ isEmpty: false, name: 'own.sauce.pesto.label' });
    });

    it.each(['choices', 'choices.9.label', 'group_ids'])(
        'marks the groups for "%s"',
        (name) => {
            expect(
                toFormField({ isEmpty: false, name }, body, VALUES).name,
            ).toBe('group_ids');
        },
    );
});
