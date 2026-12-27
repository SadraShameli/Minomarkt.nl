import { describe, expect, it } from 'vitest';

import {
    EMPTY_GROUP,
    newChoice,
    toInput,
    toValues,
} from '../../../../src/admin/components/catalogue/choice-group-values.ts';
import { ChoiceGroupInput } from '../../../../src/workflows/catalogue/schemas.ts';
import { group } from './invent-group.ts';

describe('what the form of a choice group sends', () => {
    it('is what the shop accepts', () => {
        const input = toInput(toValues(group), group);
        expect(ChoiceGroupInput.parse(input)).toEqual(input);
        expect(input.choices.map(({ id }) => id)).toEqual([
            'choice_1',
            'choice_2',
        ]);
    });

    it('names the stock only of a choice whose stock was changed', () => {
        const values = toValues(group);
        const [cheese, olives] = values.choices;
        const { choices } = toInput(
            {
                ...values,
                choices: [cheese, olives].flatMap((choice) =>
                    choice ? { ...choice, stock: 7 } : [],
                ),
            },
            group,
        );
        expect(choices[0]).toHaveProperty('stock', 7);
        expect(choices[0]).toHaveProperty('seen_stock', null);
        expect(choices[1]).not.toHaveProperty('stock');
    });

    it('can take the count of a choice away', () => {
        const values = toValues(group);
        const { choices } = toInput(
            {
                ...values,
                choices: values.choices.map((choice) => ({
                    ...choice,
                    stock: null,
                })),
            },
            group,
        );
        expect(choices[1]).toHaveProperty('stock', null);
    });

    it('has a maximum of one when customers choose one', () => {
        const input = toInput(
            {
                ...EMPTY_GROUP,
                choices: [{ ...newChoice(), label: 'Klein' }],
                maximum: null,
                staff_name: 'Maten',
                title: 'Maat',
            },
            null,
        );
        expect(ChoiceGroupInput.parse(input)).toMatchObject({
            choices: [{ id: null, label: 'Klein', price_cents: 0 }],
            maximum: 1,
        });
    });
});
