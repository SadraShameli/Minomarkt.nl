import type { DishWithChoices } from '@minomarkt/shared/choices/check-choices';
import { ProblemCode } from '@minomarkt/shared/problems';
import type {
    Choice,
    ChoiceGroup,
    LineChoice,
    Term,
} from '@minomarkt/shared/shapes/choices';
import { ChoiceKind, TermKind } from '@minomarkt/shared/values/catalogue';
import { describe, expect, it } from 'vitest';

import {
    avoidAllergens,
    checkState,
    type ChoiceState,
    chosenAnswers,
    fillChoices,
    firstLostGroup,
    loseChoice,
    pressChoice,
    seeLostChoices,
    startChoices,
} from '~/features/dish/choice-state';

const MILK: Term = {
    address: 'melk',
    drawing: null,
    id: 'milk',
    kind: TermKind.Allergen,
    name: 'Melk',
    position: 0,
    text: '',
};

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
        kind: ChoiceKind.Single,
        maximum: 0,
        minimum: 0,
        position: 0,
        required: true,
        shownWhen: null,
        title: id,
        ...changes,
    };
}

function dishWith(...choiceGroups: ChoiceGroup[]): DishWithChoices {
    return { choiceGroups, id: 'kapsalon', name: 'Kapsalon' };
}

function lineChoice(groupId: string, choiceId: string): LineChoice {
    return {
        choiceId,
        groupId,
        groupTitle: groupId,
        label: choiceId,
        priceCents: 0,
    };
}

function chosenIn(dish: DishWithChoices, state: ChoiceState): string[] {
    return chosenAnswers(dish, state).map(({ choiceId }) => choiceId);
}

function press(
    dish: DishWithChoices,
    state: ChoiceState,
    groupId: string,
    choiceId: string,
): ChoiceState {
    const pressed = dish.choiceGroups.find(({ id }) => id === groupId);
    if (pressed === undefined) {
        throw new Error(`There is no group ${groupId}.`);
    }
    return pressChoice(dish, state, pressed, choiceId, []);
}

const SIZES = group('size', [
    choice('small'),
    choice('large', { startAnswer: true }),
]);
const SAUCES = group(
    'sauces',
    ['garlic', 'samba', 'cocktail', 'curry'].map((id) => choice(id)),
    { kind: ChoiceKind.Multiple, maximum: 3, required: false },
);

describe('the start of a dish', () => {
    it('takes the start answer, or else the first available one', () => {
        const dish = dishWith(
            SIZES,
            group('meat', [
                choice('lamb', { available: false }),
                choice('chicken'),
            ]),
            group('extra', [choice('cheese')], { required: false }),
        );

        expect(chosenIn(dish, startChoices(dish, []))).toEqual([
            'large',
            'chicken',
        ]);
    });

    it('opens with the size that was pressed', () => {
        const dish = dishWith(SIZES);

        expect(chosenIn(dish, startChoices(dish, [], 'small'))).toEqual([
            'small',
        ]);
        expect(chosenIn(dish, startChoices(dish, [], 'large'))).toEqual([
            'large',
        ]);
        expect(chosenIn(dish, startChoices(dish, [], 'gone'))).toEqual([
            'large',
        ]);
    });
});

describe('a chain of conditions', () => {
    const dish = dishWith(
        group('menu', [choice('alone', { startAnswer: true }), choice('with')]),
        group('drink', [choice('cola', { startAnswer: true }), choice('tea')], {
            shownWhen: { choiceIds: ['with'], groupId: 'menu' },
        }),
        group('ice', [choice('yes', { startAnswer: true }), choice('no')], {
            shownWhen: { choiceIds: ['cola'], groupId: 'drink' },
        }),
    );

    it('shows every next group with its own start answer', () => {
        const start = startChoices(dish, []);
        expect(chosenIn(dish, start)).toEqual(['alone']);
        expect(chosenIn(dish, press(dish, start, 'menu', 'with'))).toEqual([
            'with',
            'cola',
            'yes',
        ]);
    });

    it('takes the whole chain away and starts it again later', () => {
        const opened = press(dish, startChoices(dish, []), 'menu', 'with');
        const changed = press(dish, opened, 'ice', 'no');
        const closed = press(dish, changed, 'menu', 'alone');

        expect(chosenIn(dish, closed)).toEqual(['alone']);
        expect(chosenIn(dish, press(dish, closed, 'menu', 'with'))).toEqual([
            'with',
            'cola',
            'yes',
        ]);
    });
});

describe('pressing a choice', () => {
    it('keeps one more than the maximum off and says so', () => {
        const dish = dishWith(SAUCES);
        const full = ['garlic', 'samba', 'cocktail'].reduce(
            (state, id) => press(dish, state, 'sauces', id),
            startChoices(dish, []),
        );
        const refused = press(dish, full, 'sauces', 'curry');

        expect(chosenIn(dish, refused)).toEqual([
            'garlic',
            'samba',
            'cocktail',
        ]);
        expect(refused.problems).toMatchObject([
            {
                groupId: 'sauces',
                problem: {
                    code: ProblemCode.ChoiceTooMany,
                    values: { maximum: 3 },
                },
            },
        ]);
        expect(press(dish, refused, 'sauces', 'garlic').problems).toEqual([]);
    });

    it('takes an optional single answer off, but not a required one', () => {
        const optional = dishWith({ ...SIZES, required: false });
        const required = dishWith(SIZES);

        expect(
            chosenIn(
                optional,
                press(optional, startChoices(optional, []), 'size', 'large'),
            ),
        ).toEqual([]);
        expect(
            chosenIn(
                required,
                press(required, startChoices(required, []), 'size', 'large'),
            ),
        ).toEqual(['large']);
    });

    it('names the first group without an answer and keeps the rest', () => {
        const dish = dishWith(
            SIZES,
            group('sauce', [choice('garlic')], { kind: ChoiceKind.Multiple }),
        );
        const { state, wrongGroupId } = checkState(
            dish,
            startChoices(dish, []),
            [],
        );

        expect(wrongGroupId).toBe('sauce');
        expect(state.problems).toMatchObject([
            { problem: { code: ProblemCode.ChoiceRequired } },
        ]);
        expect(chosenIn(dish, state)).toEqual(['large']);
        expect(
            checkState(dish, press(dish, state, 'sauce', 'garlic'), [])
                .wrongGroupId,
        ).toBeNull();
    });
});

describe('a lost choice', () => {
    it('asks for another answer in a required group', () => {
        const dish = dishWith(SIZES);
        const filled = fillChoices(dish, [lineChoice('size', 'huge')], []);

        expect(chosenIn(dish, filled)).toEqual([]);
        expect(firstLostGroup(dish, filled)).toBe('size');
        expect(
            checkState(dish, seeLostChoices(filled), []).wrongGroupId,
        ).toBe('size');
        expect(
            checkState(dish, press(dish, filled, 'size', 'small'), [])
                .wrongGroupId,
        ).toBeNull();
    });

    it('holds an optional group only until the customer saw it', () => {
        const dish = dishWith(SAUCES);
        const filled = fillChoices(
            dish,
            [lineChoice('sauces', 'garlic'), lineChoice('sauces', 'mayo')],
            [],
        );

        expect(chosenIn(dish, filled)).toEqual(['garlic']);
        expect(checkState(dish, filled, []).wrongGroupId).toBe('sauces');
        const seen = seeLostChoices(filled);
        expect(seen.lostGroupIds).toEqual(['sauces']);
        expect(checkState(dish, seen, []).wrongGroupId).toBeNull();
    });

    it('stays empty after the server refused the choice', () => {
        const dish = dishWith(SIZES);
        const lost = loseChoice(
            dish,
            startChoices(dish, []),
            { choiceId: 'large', groupId: 'size' },
            [],
        );

        expect(chosenIn(dish, lost)).toEqual([]);
        expect(checkState(dish, lost, []).wrongGroupId).toBe('size');
    });

    it('does not fill an optional group that was left empty', () => {
        const dish = dishWith({ ...SIZES, required: false });

        expect(chosenIn(dish, fillChoices(dish, [], []))).toEqual([]);
    });
});

describe('allergens to avoid', () => {
    const dish = dishWith(
        group('sauce', [
            choice('garlic', { allergens: [MILK], startAnswer: true }),
            choice('samba'),
            choice('cheese', { allergens: [MILK] }),
        ]),
    );

    it('takes the first other answer of a required group', () => {
        expect(chosenIn(dish, startChoices(dish, ['milk']))).toEqual([
            'samba',
        ]);
        expect(
            chosenIn(
                dish,
                avoidAllergens(dish, startChoices(dish, []), ['milk']),
            ),
        ).toEqual(['samba']);
    });

    it('never replaces what the customer chose without saying so', () => {
        const own = press(dish, startChoices(dish, []), 'sauce', 'cheese');
        const settled = avoidAllergens(dish, own, ['milk']);

        expect(chosenIn(dish, settled)).toEqual([]);
        expect(settled.lostGroupIds).toEqual(['sauce']);
    });

    it('changes nothing without a conflict', () => {
        const state = startChoices(dish, []);

        expect(avoidAllergens(dish, state, ['nuts'])).toBe(state);
    });
});
