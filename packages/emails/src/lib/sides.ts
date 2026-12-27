import {
    Direction,
    directionOf,
    type Locale,
} from '@minomarkt/shared/values/locale';

export const Edge = {
    Start: 'start',
    End: 'end',
} as const;

export type Edge = (typeof Edge)[keyof typeof Edge];

const SIDES = {
    [Direction.LeftToRight]: { [Edge.Start]: 'left', [Edge.End]: 'right' },
    [Direction.RightToLeft]: { [Edge.Start]: 'right', [Edge.End]: 'left' },
} as const;

const PADDINGS = { left: 'pl', right: 'pr' } as const;

export function sideOf(edge: Edge, locale: Locale) {
    return SIDES[directionOf(locale)][edge];
}

export function paddingAt(edge: Edge, size: string, locale: Locale): string {
    return `${PADDINGS[sideOf(edge, locale)]}-${size}`;
}
