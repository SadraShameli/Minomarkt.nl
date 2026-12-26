import { ChoiceKind } from '@minomarkt/shared/values/catalogue';
import { describe, expect, it } from 'vitest';

import {
    lacksRequiredAnswer,
    orderGroups,
    priceDependsOnChoice,
    withStartAnswer,
} from '../../../src/workflows/menu/dish-choices.ts';
import { makeChoice, makeGroup } from './examples.ts';

function startOf(group: ReturnType<typeof makeGroup>, ...own: string[]) {
    return withStartAnswer(group, new Set(own))
        .choices.filter(({ startAnswer }) => startAnswer)
        .map(({ id }) => id);
}

describe('the order of groups', () => {
    it('is required first and a dependent one below its group', () => {
        const groups = [
            makeGroup('extra', { position: 1 }),
            makeGroup('which', {
                position: 2,
                required: true,
                shownWhen: { choiceIds: ['drink-1'], groupId: 'drink' },
            }),
            makeGroup('drink', { position: 3 }),
            makeGroup('base', { position: 4, required: true }),
        ];
        expect(orderGroups(groups).map(({ id }) => id)).toEqual([
            'base',
            'extra',
            'drink',
            'which',
        ]);
    });

    it('keeps groups that wait for each other or for nothing', () => {
        const after = (groupId: string) => ({
            shownWhen: { choiceIds: ['any'], groupId },
        });
        const groups = [
            makeGroup('one', after('two')),
            makeGroup('two', after('one')),
            makeGroup('gone', after('unknown')),
        ];
        expect(orderGroups(groups)).toHaveLength(3);
    });
});

describe('the start answer', () => {
    const choices = [
        makeChoice('first'),
        makeChoice('default', { startAnswer: true }),
        makeChoice('own', { ingredientId: 'garlic' }),
    ];

    it('follows an ingredient of the dish before the default', () => {
        const group = makeGroup('sauce', { choices });
        expect(startOf(group, 'garlic')).toEqual(['own']);
        expect(startOf(group)).toEqual(['default']);
    });

    it('is the first available one only when required', () => {
        const plain = [
            makeChoice('off', { available: false, startAnswer: true }),
            makeChoice('on'),
        ];
        expect(startOf(makeGroup('a', { choices: plain }))).toEqual([]);
        expect(
            startOf(makeGroup('a', { choices: plain, required: true })),
        ).toEqual(['on']);
    });

    it('may be more than one when several answers are allowed', () => {
        const several = makeGroup('extra', {
            choices: [
                makeChoice('a', { startAnswer: true }),
                makeChoice('b', { startAnswer: true }),
                makeChoice('c', { ingredientId: 'garlic' }),
            ],
            kind: ChoiceKind.Multiple,
            required: true,
        });
        expect(startOf(several, 'garlic')).toEqual(['a', 'b']);
    });
});

describe('what a required group does to the dish', () => {
    const large = makeChoice('large', { priceCents: 200 });
    const small = makeChoice('small');

    it('gives a "from" price when available answers differ', () => {
        const choices = [small, large];
        const isFrom = (values: Parameters<typeof makeGroup>[1]) =>
            priceDependsOnChoice([makeGroup('size', values)]);
        expect(isFrom({ choices, required: true })).toBe(true);
        expect(isFrom({ choices })).toBe(false);
        expect(
            isFrom({
                choices: [small, { ...large, available: false }],
                required: true,
            }),
        ).toBe(false);
    });

    it('switches the dish off when no answer is left', () => {
        const choices = [{ ...small, available: false }];
        const lacks = (values: Parameters<typeof makeGroup>[1]) =>
            lacksRequiredAnswer([makeGroup('size', { choices, ...values })]);
        expect(lacks({ required: true })).toBe(true);
        expect(lacks({ required: false })).toBe(false);
        expect(
            lacks({
                required: true,
                shownWhen: { choiceIds: ['yes'], groupId: 'other' },
            }),
        ).toBe(false);
        expect(
            lacks({ choices: [small], minimum: 2, required: true }),
        ).toBe(true);
    });
});
