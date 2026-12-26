import type { Choice, ChoiceGroup } from '@minomarkt/shared/shapes/choices';
import { ChoiceKind } from '@minomarkt/shared/values/catalogue';

function availableChoices({ choices }: ChoiceGroup): Choice[] {
    return choices.filter(({ available }) => available);
}

export function orderGroups(groups: readonly ChoiceGroup[]): ChoiceGroup[] {
    const sorted = groups.toSorted(
        (one, other) =>
            Number(other.required) - Number(one.required) ||
            one.position - other.position,
    );
    const ids = new Set(groups.map(({ id }) => id));
    const isBelowAnother = ({ id, shownWhen }: ChoiceGroup): boolean =>
        shownWhen !== null &&
        shownWhen.groupId !== id &&
        ids.has(shownWhen.groupId);
    const placed = new Set<ChoiceGroup>();
    const place = (group: ChoiceGroup): void => {
        if (placed.has(group)) {
            return;
        }
        placed.add(group);
        for (const next of sorted) {
            if (next.shownWhen?.groupId === group.id) {
                place(next);
            }
        }
    };
    const first = sorted.filter((group) => !isBelowAnother(group));
    for (const group of [...first, ...sorted]) {
        place(group);
    }
    return [...placed];
}

export function withStartAnswer(
    group: ChoiceGroup,
    ingredientIds: ReadonlySet<string>,
): ChoiceGroup {
    const available = availableChoices(group);
    const single =
        available.find(
            ({ ingredientId }) =>
                ingredientId !== null && ingredientIds.has(ingredientId),
        ) ??
        available.find(({ startAnswer }) => startAnswer) ??
        (group.required ? available[0] : undefined);
    return {
        ...group,
        choices: group.choices.map((choice) => ({
            ...choice,
            startAnswer:
                group.kind === ChoiceKind.Single
                    ? choice === single
                    : choice.available && choice.startAnswer,
        })),
    };
}

export function priceDependsOnChoice(
    groups: readonly ChoiceGroup[],
): boolean {
    return groups
        .filter(({ required }) => required)
        .some(
            (group) =>
                new Set(
                    availableChoices(group).map(
                        ({ priceCents }) => priceCents,
                    ),
                ).size > 1,
        );
}

export function lacksRequiredAnswer(
    groups: readonly ChoiceGroup[],
): boolean {
    return groups.some(
        (group) =>
            group.required &&
            group.shownWhen === null &&
            availableChoices(group).length < Math.max(1, group.minimum),
    );
}
