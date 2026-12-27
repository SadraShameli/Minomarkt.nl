import type { ChoiceGroup } from '../shapes/choices.ts';

export function mustChoose({
    choiceGroups,
}: {
    readonly choiceGroups: readonly Pick<ChoiceGroup, 'required'>[];
}): boolean {
    return choiceGroups.some(({ required }) => required);
}
