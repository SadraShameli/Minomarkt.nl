import type { Moment } from '@minomarkt/shared/shapes/basics';

interface Changed {
    readonly updated_at: Date;
}

export function momentsOf(rows: readonly Changed[]): Date[] {
    return rows.map(({ updated_at }) => updated_at);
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
