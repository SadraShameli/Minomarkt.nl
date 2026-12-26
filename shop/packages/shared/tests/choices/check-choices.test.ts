import { describe, expect, it } from 'vitest';

import {
    checkChoices,
    choicePriceCents,
} from '../../src/choices/check-choices.ts';
import { visibleGroups } from '../../src/choices/visible-groups.ts';
import type {
    Choice,
    ChoiceAnswers,
    ChoiceGroup,
    Term,
} from '../../src/shapes/choices.ts';

const milk: Term = {
    id: 'milk',
    kind: 'allergen',
    name: 'Melk',
    address: 'melk',
    text: '',
    drawing: null,
    position: 0,
};

const choice = (id: string, changes: Partial<Choice> = {}): Choice => ({
    id,
    label: `Label ${id}`,
    text: '',
    priceCents: 50,
    startAnswer: false,
    available: true,
    stock: null,
    allergens: [],
    ingredientId: null,
    position: 0,
    ...changes,
});

const group = (
    id: string,
    choices: Choice[],
    changes: Partial<ChoiceGroup> = {},
): ChoiceGroup => ({
    id,
    title: `Title ${id}`,
    helpText: '',
    kind: 'multiple',
    required: false,
    minimum: 0,
    maximum: 0,
    shownWhen: null,
    choices,
    position: 0,
    ...changes,
});

const check = (
    choiceGroups: ChoiceGroup[],
    answers: ChoiceAnswers,
    avoid: string[] = [],
) => checkChoices({ id: 'dish', name: 'Grill', choiceGroups }, answers, avoid);

const answer = (groupId: string, ...choiceIds: string[]) => ({
    groupId,
    choiceIds,
});

const idsOf = (result: ReturnType<typeof check>) =>
    result.choices.map(({ choiceId }) => choiceId);

const codesOf = (result: ReturnType<typeof check>) =>
    result.problems.map(({ groupId, problem }) => [groupId, problem.code]);

const dish = { id: 'dish', name: 'Grill' };
const sauces = [choice('garlic'), choice('chili'), choice('curry')];

describe('answers of a group', () => {
    it('gives name, price and id of an answer', () => {
        expect(check([group('sauce', sauces)], [answer('sauce', 'chili')]))
            .toEqual({
                choices: [
                    {
                        groupId: 'sauce',
                        groupTitle: 'Title sauce',
                        choiceId: 'chili',
                        label: 'Label chili',
                        priceCents: 50,
                    },
                ],
                problems: [],
            });
    });

    it('keeps the first answer of a single group', () => {
        const result = check(
            [group('sauce', sauces, { kind: 'single', maximum: 1 })],
            [answer('sauce', 'chili', 'garlic')],
        );

        expect(idsOf(result)).toEqual(['chili']);
        expect(result.problems).toEqual([]);
    });

    it('counts the same answer once', () => {
        const result = check(
            [group('sauce', sauces, { maximum: 1 })],
            [answer('sauce', 'chili', 'chili'), answer('sauce', 'chili')],
        );

        expect(idsOf(result)).toEqual(['chili']);
        expect(result.problems).toEqual([]);
    });

    it('joins the answers of a group that is named twice', () => {
        const result = check(
            [group('sauce', sauces)],
            [answer('sauce', 'garlic'), answer('sauce', 'chili')],
        );

        expect(idsOf(result)).toEqual(['garlic', 'chili']);
    });

    it('gives the same order whatever was chosen first', () => {
        const groups = [group('sauce', sauces), group('bread', [choice('pita')])];

        expect(
            check(groups, [
                answer('bread', 'pita'),
                answer('sauce', 'curry', 'garlic'),
            ]),
        ).toEqual(
            check(groups, [
                answer('sauce', 'garlic', 'curry'),
                answer('bread', 'pita'),
            ]),
        );
    });

    it('ignores a group that the dish does not have', () => {
        expect(
            check([group('sauce', sauces)], [answer('other', 'chili')]),
        ).toEqual({ choices: [], problems: [] });
    });
});

describe('number of answers', () => {
    const named = { dish, group: { id: 'sauce', name: 'Title sauce' } };

    it.each([
        ['without the group', []],
        ['with an empty answer', [answer('sauce')]],
    ])('asks for a required answer %s', (_, answers) => {
        expect(
            check([group('sauce', sauces, { required: true })], answers)
                .problems,
        ).toEqual([
            {
                groupId: 'sauce',
                problem: { code: 'choice_required', values: named },
            },
        ]);
    });

    it('accepts one answer in a required group without a minimum', () => {
        expect(
            check(
                [group('sauce', sauces, { required: true })],
                [answer('sauce', 'chili')],
            ).problems,
        ).toEqual([]);
    });

    it('does not count the minimum when nothing is chosen', () => {
        expect(
            check([group('sauce', sauces, { minimum: 2 })], []).problems,
        ).toEqual([]);
    });

    it.each([false, true])(
        'refuses fewer than the minimum, required: %s',
        (required) => {
            expect(
                check(
                    [group('sauce', sauces, { minimum: 2, required })],
                    [answer('sauce', 'chili')],
                ),
            ).toEqual({
                choices: [],
                problems: [
                    {
                        groupId: 'sauce',
                        problem: {
                            code: 'choice_too_few',
                            values: { ...named, minimum: 2 },
                        },
                    },
                ],
            });
        },
    );

    it('refuses more than the maximum', () => {
        expect(
            check(
                [group('sauce', sauces, { maximum: 2 })],
                [answer('sauce', 'garlic', 'chili', 'curry')],
            ),
        ).toEqual({
            choices: [],
            problems: [
                {
                    groupId: 'sauce',
                    problem: {
                        code: 'choice_too_many',
                        values: { ...named, maximum: 2 },
                    },
                },
            ],
        });
    });

    it('accepts exactly the maximum, and any number with 0', () => {
        const all = [answer('sauce', 'garlic', 'chili', 'curry')];

        expect(
            check([group('sauce', sauces, { maximum: 3 })], all).problems,
        ).toEqual([]);
        expect(
            check([group('sauce', sauces, { maximum: 0 })], all).problems,
        ).toEqual([]);
    });
});

describe('answers that are not possible', () => {
    it('names an answer that is off and keeps the good one', () => {
        const result = check(
            [
                group('sauce', [
                    choice('garlic'),
                    choice('chili', { available: false }),
                ]),
            ],
            [answer('sauce', 'chili', 'garlic')],
        );

        expect(idsOf(result)).toEqual(['garlic']);
        expect(result.problems).toEqual([
            {
                groupId: 'sauce',
                problem: {
                    code: 'choice_off',
                    values: {
                        dish,
                        group: { id: 'sauce', name: 'Title sauce' },
                        choice: { id: 'chili', name: 'Label chili' },
                    },
                },
            },
        ]);
    });

    it('gives the id of an answer that is gone', () => {
        expect(
            check([group('sauce', sauces)], [answer('sauce', 'gone')])
                .problems,
        ).toEqual([
            {
                groupId: 'sauce',
                problem: {
                    code: 'choice_off',
                    values: {
                        dish,
                        group: { id: 'sauce', name: 'Title sauce' },
                        choice: { id: 'gone', name: '' },
                    },
                },
            },
        ]);
    });

    it('refuses an answer with an allergen to avoid', () => {
        const groups = [group('sauce', [choice('garlic', { allergens: [milk] })])];
        const answers = [answer('sauce', 'garlic')];

        expect(check(groups, answers, ['nuts']).problems).toEqual([]);
        expect(check(groups, answers, ['milk'])).toEqual({
            choices: [],
            problems: [
                {
                    groupId: 'sauce',
                    problem: {
                        code: 'has_your_allergen',
                        values: {
                            dish,
                            choice: { id: 'garlic', name: 'Label garlic' },
                            allergens: [{ id: 'milk', name: 'Melk' }],
                        },
                    },
                },
            ],
        });
    });

    it('calls an answer off before it looks at allergens', () => {
        const off = choice('garlic', { available: false, allergens: [milk] });

        expect(
            codesOf(
                check(
                    [group('sauce', [off])],
                    [answer('sauce', 'garlic')],
                    ['milk'],
                ),
            ),
        ).toEqual([['sauce', 'choice_off']]);
    });
});

describe('groups that show after an answer', () => {
    const menu = group('menu', [choice('yes'), choice('no')], {
        kind: 'single',
    });
    const drink = group('drink', [choice('cola'), choice('water')], {
        required: true,
        shownWhen: { groupId: 'menu', choiceIds: ['yes'] },
    });
    const ice = group('ice', [choice('with-ice')], {
        required: true,
        shownWhen: { groupId: 'drink', choiceIds: ['cola'] },
    });

    it.each([
        ['in order', [menu, drink, ice]],
        ['the other way round', [ice, drink, menu]],
    ])('follows a chain %s', (_, groups) => {
        const shownFor = (answers: ChoiceAnswers) =>
            visibleGroups(groups, answers)
                .map(({ id }) => id)
                .sort();

        expect(shownFor([])).toEqual(['menu']);
        expect(shownFor([answer('menu', 'yes')])).toEqual(['drink', 'menu']);
        expect(
            shownFor([answer('menu', 'yes'), answer('drink', 'cola')]),
        ).toEqual(['drink', 'ice', 'menu']);
        expect(
            shownFor([answer('menu', 'no'), answer('drink', 'cola')]),
        ).toEqual(['menu']);
    });

    it('checks a group that shows', () => {
        expect(
            codesOf(check([menu, drink, ice], [answer('menu', 'yes')])),
        ).toEqual([['drink', 'choice_required']]);
    });

    it('drops answers and problems of hidden groups', () => {
        const result = check(
            [menu, drink, ice],
            [
                answer('menu', 'no'),
                answer('drink', 'cola'),
                answer('ice', 'gone'),
            ],
        );

        expect(idsOf(result)).toEqual(['no']);
        expect(result.problems).toEqual([]);
    });

    it('does not open a group by an answer that is refused', () => {
        const result = check(
            [
                group('menu', [choice('yes', { available: false })]),
                drink,
            ],
            [answer('menu', 'yes')],
        );

        expect(codesOf(result)).toEqual([['menu', 'choice_off']]);
    });

    it('does not open a group by an answer that a single group drops', () => {
        const result = check([menu, drink], [answer('menu', 'no', 'yes')]);

        expect(idsOf(result)).toEqual(['no']);
        expect(result.problems).toEqual([]);
    });

    it('keeps groups hidden that wait for each other or for nothing', () => {
        const first = group('first', [choice('a')], {
            shownWhen: { groupId: 'second', choiceIds: ['b'] },
        });
        const second = group('second', [choice('b')], {
            shownWhen: { groupId: 'first', choiceIds: ['a'] },
        });
        const lost = group('lost', [choice('c')], {
            shownWhen: { groupId: 'gone', choiceIds: ['d'] },
        });

        expect(
            visibleGroups(
                [first, second, lost],
                [
                    answer('first', 'a'),
                    answer('second', 'b'),
                    answer('gone', 'd'),
                ],
            ),
        ).toEqual([]);
    });
});

describe('price of a choice', () => {
    it('takes the own price of the dish, also when it is free', () => {
        expect(choicePriceCents(100, 60)).toBe(60);
        expect(choicePriceCents(100, 0)).toBe(0);
    });

    it('takes the price of the group without an own price', () => {
        expect(choicePriceCents(100, null)).toBe(100);
    });
});
