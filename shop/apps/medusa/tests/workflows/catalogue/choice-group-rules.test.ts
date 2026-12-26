import { ProblemCode } from '@minomarkt/shared/problems';
import { ChoiceKind } from '@minomarkt/shared/values/catalogue';
import { describe, expect, it } from 'vitest';

import { readProblem } from '../../../src/lib/problem.ts';
import {
    checkAmounts,
    checkCondition,
    checkRemovedChoices,
    type KnownGroup,
    withFixedMaximum,
} from '../../../src/workflows/catalogue/choice-group-rules.ts';
import type {
    ChoiceGroupInput,
    ChoiceInput,
} from '../../../src/workflows/catalogue/schemas.ts';

const choice: ChoiceInput = {
    allergen_ids: [],
    available: true,
    id: null,
    ingredient_id: null,
    label: 'Verzonnen keuze',
    preselected: false,
    price_cents: 50,
    short_text: null,
};

const group: ChoiceGroupInput = {
    choices: Array.from({ length: 40 }, () => choice),
    help_text: null,
    kind: ChoiceKind.Multiple,
    maximum: 0,
    minimum: 0,
    required: false,
    shown_when: null,
    staff_name: 'Verzonnen groep',
    title: 'Saus',
};

function known(id: string, waitsFor: string | null): KnownGroup {
    return {
        choiceIds: [`${id}_choice`],
        id,
        name: `Groep ${id}`,
        shownWhen:
            waitsFor === null
                ? null
                : { choiceIds: [`${waitsFor}_choice`], groupId: waitsFor },
    };
}

function problemOf(work: () => void) {
    try {
        work();
        return null;
    } catch (error) {
        return readProblem(error);
    }
}

describe('the number of answers', () => {
    it.each([
        [0, 0],
        [0, 1],
        [1, 1],
        [1, 2],
        [1, 3],
        [1, 32],
        [1, 0],
        [2, 2],
    ])('may be from %i to %i', (minimum, maximum) => {
        expect(
            problemOf(() => checkAmounts({ ...group, maximum, minimum })),
        ).toBeNull();
    });

    it.each([
        [{ maximum: 2, minimum: 3 }],
        [{ choices: [choice], maximum: 0, minimum: 2 }],
    ])('is refused when nobody can give it', (wrong) => {
        expect(
            problemOf(() => checkAmounts({ ...group, ...wrong })),
        ).toMatchObject({
            code: ProblemCode.DetailsMissing,
            values: { fields: [{ field: 'minimum' }] },
        });
    });

    it('is always one for a group with one answer', () => {
        const single = { ...group, kind: ChoiceKind.Single, maximum: 5 };
        expect(withFixedMaximum(single).maximum).toBe(1);
        expect(withFixedMaximum({ ...group, maximum: 5 }).maximum).toBe(5);
    });

    it('is not passed by the answers that start as chosen', () => {
        const chosen = { ...choice, preselected: true };
        expect(
            problemOf(() =>
                checkAmounts({
                    ...group,
                    choices: [chosen, chosen],
                    maximum: 1,
                }),
            )?.code,
        ).toBe(ProblemCode.DetailsMissing);
    });
});

describe('a group that waits for another', () => {
    const self = { id: 'a', name: 'Groep a' };
    const waitFor = (id: string) => ({
        choice_ids: [`${id}_choice`],
        group_id: id,
    });

    it('may wait for a chain that ends', () => {
        const others = [known('b', 'c'), known('c', null)];
        expect(
            problemOf(() => checkCondition(self, waitFor('b'), others)),
        ).toBeNull();
    });

    it('may not wait for itself', () => {
        expect(
            problemOf(() => checkCondition(self, waitFor('a'), [])),
        ).toEqual({
            code: ProblemCode.ConditionCircle,
            values: { groups: [self] },
        });
    });

    it('names every group of a circle', () => {
        const others = [known('b', 'c'), known('c', 'a')];
        expect(
            problemOf(() => checkCondition(self, waitFor('b'), others)),
        ).toEqual({
            code: ProblemCode.ConditionCircle,
            values: {
                groups: [
                    self,
                    { id: 'b', name: 'Groep b' },
                    { id: 'c', name: 'Groep c' },
                ],
            },
        });
    });

    it('stops at an old circle that it is not in', () => {
        const others = [known('b', 'c'), known('c', 'b')];
        expect(
            problemOf(() => checkCondition(self, waitFor('b'), others)),
        ).toBeNull();
    });

    it('needs an answer that exists in that group', () => {
        const condition = { choice_ids: ['gone'], group_id: 'b' };
        expect(
            problemOf(() =>
                checkCondition(self, condition, [known('b', null)]),
            )?.code,
        ).toBe(ProblemCode.DetailsMissing);
    });

    it('keeps the answer that it waits for', () => {
        const others = [known('b', 'a')];
        expect(
            problemOf(() => checkRemovedChoices('a', ['a_choice'], others)),
        ).toEqual({
            code: ProblemCode.StillUsed,
            values: { by: [{ id: 'b', name: 'Groep b' }] },
        });
        expect(
            problemOf(() => checkRemovedChoices('a', ['other'], others)),
        ).toBeNull();
    });
});
