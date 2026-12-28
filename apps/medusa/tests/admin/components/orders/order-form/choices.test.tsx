import { inventTerm } from '@minomarkt/medusa/tests/workflows/staff-orders/invent-facts';
import type {
    Choice,
    ChoiceAnswers,
    ChoiceGroup,
} from '@minomarkt/shared/shapes/choices';
import { ChoiceKind } from '@minomarkt/shared/values/catalogue';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Choices } from '~/admin/components/orders/order-form/choices';
import {
    answersFromOrder,
    startAnswers,
} from '~/admin/components/orders/order-form/draft';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

function choice(id: string, changes: Partial<Choice> = {}): Choice {
    return {
        allergens: [],
        available: true,
        id,
        ingredientId: null,
        label: id,
        position: 0,
        priceCents: 0,
        startAnswer: false,
        stock: null,
        text: '',
        ...changes,
    };
}

function group(
    id: string,
    choices: Choice[],
    changes: Partial<ChoiceGroup> = {},
): ChoiceGroup {
    return {
        choices,
        helpText: '',
        id,
        isSize: false,
        kind: ChoiceKind.Single,
        maximum: 0,
        minimum: 0,
        position: 0,
        required: false,
        shownWhen: null,
        title: id,
        ...changes,
    };
}

const DISH = {
    choiceGroups: [
        group('Bodem', [choice('Dun'), choice('Dik')], { required: true }),
        group(
            'Saus',
            [
                choice('Knoflook', { allergens: [inventTerm('Melk')] }),
                choice('Sambal'),
                choice('Op', { available: false }),
            ],
            {
                kind: ChoiceKind.Multiple,
                maximum: 2,
                shownWhen: { choiceIds: ['Dik'], groupId: 'Bodem' },
            },
        ),
    ],
    id: 'dish_pizza',
    name: 'Pizza Voorbeeld',
};

function Form({ onAnswers }: { onAnswers: (answers: ChoiceAnswers) => void }) {
    const [answers, setAnswers] = useState<ChoiceAnswers>([]);
    return (
        <Choices
            allergenIdsToAvoid={['Melk']}
            answers={answers}
            dish={DISH}
            onChange={(after) => {
                setAnswers(after);
                onAnswers(after);
            }}
        />
    );
}

describe('the choices of a dish', () => {
    it('names a missing choice at its field', () => {
        render(<Form onAnswers={vi.fn()} />);
        expect(screen.getByRole('alert').textContent).toBe(
            'Kies nog Bodem bij Pizza Voorbeeld.',
        );
        fireEvent.click(screen.getByRole('radio', { name: 'Dun' }));
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('shows a group only after the choice it waits for', () => {
        const onAnswers = vi.fn();
        render(<Form onAnswers={onAnswers} />);
        expect(screen.queryByRole('group', { name: 'Saus' })).toBeNull();
        fireEvent.click(screen.getByRole('radio', { name: 'Dik' }));
        fireEvent.click(screen.getByRole('checkbox', { name: 'Sambal' }));
        expect(onAnswers).toHaveBeenLastCalledWith([
            { choiceIds: ['Dik'], groupId: 'Bodem' },
            { choiceIds: ['Sambal'], groupId: 'Saus' },
        ]);
    });

    it('keeps a choice that is off closed and names an allergen', () => {
        render(<Form onAnswers={vi.fn()} />);
        fireEvent.click(screen.getByRole('radio', { name: 'Dik' }));
        expect(screen.getByRole('checkbox', { name: 'Op' })).toHaveProperty(
            'disabled',
            true,
        );
        fireEvent.click(screen.getByRole('checkbox', { name: 'Knoflook' }));
        expect(screen.getByRole('alert').textContent).toBe(
            'Let op: Pizza Voorbeeld bevat Melk.',
        );
    });
});

describe('the answers to start with', () => {
    it('takes the start answers that are available', () => {
        const start = { startAnswer: true };
        expect(
            startAnswers({
                choiceGroups: [
                    group('Bodem', [choice('Dun', start), choice('Dik')]),
                    group('Saus', [
                        choice('Op', { ...start, available: false }),
                    ]),
                ],
            }),
        ).toEqual([{ choiceIds: ['Dun'], groupId: 'Bodem' }]);
    });

    it('reads the choices of an order, but not of an old one', () => {
        const ordered = {
            choiceId: 'Dun',
            groupId: 'Bodem',
            groupTitle: 'Bodem',
            label: 'Dun',
            priceCents: 0,
        };
        expect(answersFromOrder([ordered])).toEqual([
            { choiceIds: ['Dun'], groupId: 'Bodem' },
        ]);
        expect(answersFromOrder([{ ...ordered, choiceId: null }])).toBeNull();
    });
});
