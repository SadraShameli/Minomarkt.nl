import type { DishCard, Package } from '@minomarkt/shared/shapes/catalogue';
import type { Choice, ChoiceGroup } from '@minomarkt/shared/shapes/choices';

import { sumOf } from './divide.ts';

type PricedDish = Pick<DishCard, 'offer' | 'priceCents' | 'requiredCents'>;

type PricedPackage = Pick<
    Package,
    'dishesCents' | 'priceCents' | 'requiredCents'
>;

type PackagePrices = { nowCents: number; wasCents: number };

function answerCents(
    { id, priceCents }: Choice,
    group: ChoiceGroup,
    groups: readonly ChoiceGroup[],
): number {
    const following = groups.filter(
        ({ required, shownWhen }) =>
            required &&
            shownWhen?.groupId === group.id &&
            shownWhen.choiceIds.includes(id),
    );
    return priceCents + sumOf(following, (next) => lowestOfGroup(next, groups));
}

function cheapestAnswers(
    group: ChoiceGroup,
    groups: readonly ChoiceGroup[],
): number[] {
    return group.choices
        .filter(({ available }) => available)
        .map((choice) => answerCents(choice, group, groups))
        .toSorted((one, other) => one - other)
        .slice(0, Math.max(1, group.minimum));
}

function lowestOfGroup(
    group: ChoiceGroup,
    groups: readonly ChoiceGroup[],
): number {
    return sumOf(cheapestAnswers(group, groups), (cents) => cents);
}

export function surchargeOf(
    choice: Choice,
    group: ChoiceGroup,
    groups: readonly ChoiceGroup[],
): number {
    const includedCents = group.required
        ? (cheapestAnswers(group, groups).at(-1) ?? 0)
        : 0;
    return Math.max(0, answerCents(choice, group, groups) - includedCents);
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

export function lowestPackagePrice({
    dishesCents,
    priceCents,
    requiredCents,
}: PricedPackage): PackagePrices | null {
    return dishesCents === null || priceCents === null
        ? null
        : {
              nowCents: priceCents + requiredCents,
              wasCents: dishesCents + requiredCents,
          };
}
