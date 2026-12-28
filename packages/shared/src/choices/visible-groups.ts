import type { ChoiceAnswers, ChoiceGroup } from '../shapes/choices.ts';

export function answersOf(answers: ChoiceAnswers, groupId: string): string[] {
    return [
        ...new Set(
            answers
                .filter((answer) => answer.groupId === groupId)
                .flatMap((answer) => answer.choiceIds),
        ),
    ];
}

export function visibleGroups(
    groups: readonly ChoiceGroup[],
    answers: ChoiceAnswers,
): ChoiceGroup[] {
    const visibleIds = new Set<string>();

    const mayShow = ({ shownWhen }: ChoiceGroup): boolean =>
        shownWhen === null ||
        (visibleIds.has(shownWhen.groupId) &&
            answersOf(answers, shownWhen.groupId).some((choiceId) =>
                shownWhen.choiceIds.includes(choiceId),
            ));

    let sizeBefore: number;
    do {
        sizeBefore = visibleIds.size;
        for (const group of groups) {
            if (mayShow(group)) {
                visibleIds.add(group.id);
            }
        }
    } while (visibleIds.size > sizeBefore);

    return groups.filter((group) => visibleIds.has(group.id));
}
