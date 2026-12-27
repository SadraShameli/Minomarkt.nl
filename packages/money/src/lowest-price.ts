import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import type { ChoiceGroup } from '@minomarkt/shared/shapes/choices';

import { sumOf } from './divide.ts';

type PricedDish = Pick<DishCard, 'offer' | 'priceCents' | 'requiredCents'>;

function lowestOfGroup(
    group: ChoiceGroup,
    groups: readonly ChoiceGroup[],
): number {
    const prices = group.choices
        .filter(({ available }) => available)
        .map(({ id, priceCents }) => {
            const following = groups.filter(
                ({ required, shownWhen }) =>
                    required &&
                    shownWhen?.groupId === group.id &&
                    shownWhen.choiceIds.includes(id),
            );
            return (
                priceCents +
                sumOf(following, (next) => lowestOfGroup(next, groups))
            );
        })
        .toSorted((one, other) => one - other);
    return sumOf(
        prices.slice(0, Math.max(1, group.minimum)),
        (priceCents) => priceCents,
    );
}

export function requiredChoicesCents(groups: readonly ChoiceGroup[]): number {
    return sumOf(
        groups.filter(
            ({ required, shownWhen }) => required && shownWhen === null,
        ),
        (group) => lowestOfGroup(group, groups),
    );
}

export function lowestPrice({
    offer,
    priceCents,
    requiredCents,
}: PricedDish): number | null {
    const dishCents = offer?.priceCents ?? priceCents;
    return dishCents === null ? null : dishCents + requiredCents;
}
