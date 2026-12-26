import type { Moment } from '@minomarkt/shared/shapes/basics';

import type { PriceRow } from '../catalogue/write-price-change.ts';

interface Changed {
    readonly updated_at: Date;
}

export function momentsOf(rows: readonly Changed[]): Date[] {
    return rows.map(({ updated_at }) => updated_at);
}

export function priceMoments(rows: readonly PriceRow[], now: Date): Date[] {
    return rows
        .flatMap(({ valid_from, valid_to }) => [
            valid_from,
            ...(valid_to === null ? [] : [valid_to]),
        ])
        .filter((moment) => moment <= now);
}

export function lastOf(
    first: Date,
    others: readonly (Date | Moment)[],
): Moment {
    return new Date(
        others.reduce(
            (last, moment) => Math.max(last, new Date(moment).getTime()),
            first.getTime(),
        ),
    ).toISOString();
}
