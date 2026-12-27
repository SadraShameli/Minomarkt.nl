import type { ChoiceGroup } from '@minomarkt/shared/shapes/choices';

export const KnownGroup = {
    Size: 'Formaat',
    Style: 'Stijl',
    BaseSauce: 'Bodemsaus',
    Glaze: 'Glazuur',
    Side: 'Patat of rijst',
} as const;

export type KnownGroup = (typeof KnownGroup)[keyof typeof KnownGroup];

export function knownGroupOf({
    dutchTitle,
    isSize,
    title,
}: Pick<ChoiceGroup, 'dutchTitle' | 'isSize' | 'title'>): KnownGroup | null {
    const known = dutchTitle ?? title;
    return isSize
        ? KnownGroup.Size
        : (Object.values(KnownGroup).find((group) => group === known) ?? null);
}

export const PIZZA_FACT_GROUPS = [
    KnownGroup.Style,
    KnownGroup.BaseSauce,
] as const;

export interface FactValue {
    readonly label: string;
    readonly surcharge: string;
}

export interface Fact {
    readonly label: string;
    readonly values: readonly FactValue[];
}
