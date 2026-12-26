import type { ChoiceGroupForOwner } from '../../../../src/workflows/catalogue/read/read-choice-groups.ts';

const choice = {
    allergen_ids: [],
    available: true,
    held: 0,
    ingredient_id: null,
    off_until: null,
    preselected: false,
    price_cents: 100,
    short_text: null,
    stock: null,
};

export const group: ChoiceGroupForOwner = {
    choices: [
        { ...choice, id: 'choice_1', label: 'Kaas', variant_id: 'variant_1' },
        {
            ...choice,
            held: 2,
            id: 'choice_2',
            label: 'Olijven',
            stock: 7,
            variant_id: 'variant_2',
        },
    ],
    dishes: [{ id: 'prod_1', name: 'Verzonnen pizza' }],
    help_text: null,
    id: 'chgroup_1',
    kind: 'multiple',
    maximum: 3,
    minimum: 0,
    position: 0,
    required: false,
    shown_when: null,
    staff_name: "Extra's bij pizza",
    state: 'state_1',
    title: "Extra's",
};
