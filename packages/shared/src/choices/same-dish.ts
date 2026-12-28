import type { LineChoice } from '../shapes/choices.ts';

type Answer = Pick<LineChoice, 'choiceId' | 'groupId'>;

type OrderedDish = {
    readonly choices: readonly Answer[];
    readonly dishId: string;
};

export function answerMarks(choices: readonly Answer[]): string[] {
    return choices
        .map(({ choiceId, groupId }) => `${groupId}:${choiceId}`)
        .toSorted();
}

export function hasSameAnswers(
    one: readonly Answer[],
    other: readonly Answer[],
): boolean {
    return (
        new Set(answerMarks(one)).symmetricDifference(
            new Set(answerMarks(other)),
        ).size === 0
    );
}

export function isSameOrderedDish(
    one: OrderedDish,
    other: OrderedDish,
): boolean {
    return (
        one.dishId === other.dishId && hasSameAnswers(one.choices, other.choices)
    );
}
