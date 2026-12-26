import type {
    DishChoiceForOwner,
    DishChoicesForOwner,
} from '../../../../src/workflows/catalogue/read/read-dish-choices.ts';

const EMPTY = {
    available: null,
    held: 0,
    label: null,
    offUntil: null,
    priceCents: null,
    stock: null,
};

function choice(
    id: string,
    labelInGroup: string,
    changes: Partial<DishChoiceForOwner> = {},
): DishChoiceForOwner {
    return {
        id,
        isAvailableInGroup: true,
        isStartAnswer: false,
        labelInGroup,
        own: EMPTY,
        priceCentsInGroup: 100,
        ...changes,
    };
}

export const CHOICES: DishChoicesForOwner = {
    groups: [
        {
            choices: [
                choice('tomato', 'Tomatensaus', { isStartAnswer: true }),
                choice('pesto', 'Pestosaus', {
                    own: { ...EMPTY, held: 2, stock: 5 },
                }),
            ],
            id: 'sauce',
            kind: 'single',
            staffName: 'Saus bij pizza',
            title: 'Bodemsaus',
        },
        {
            choices: [choice('small', 'Klein')],
            id: 'size',
            kind: 'single',
            staffName: 'Formaat pizza',
            title: 'Formaat',
        },
    ],
    state: 'state_1',
};
