import type { OrderingSettings } from '@minomarkt/shared/settings/ordering';
import type { Moment } from '@minomarkt/shared/shapes/basics';

export function comingOpening(
    { reopensAt }: Pick<OrderingSettings, 'reopensAt'>,
    now: Date = new Date(),
): Moment | null {
    return reopensAt !== null && new Date(reopensAt) > now ? reopensAt : null;
}
