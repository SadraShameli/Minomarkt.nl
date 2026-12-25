import type { MenuItem } from '~/scripts/menu-book-tv/menu';

const TITLE_UNITS = 1.6;
const META_LINE_UNITS = 0.8;
const META_LINE_CHARACTERS = 68;

export interface PizzaKind {
    id: number;
    units: number;
}

interface FilledColumn {
    ids: Set<number>;
    units: number;
}

export function kindUnits(items: readonly MenuItem[]): number {
    return items.length === 0
        ? 0
        : items.reduce(
              (total, { description }) =>
                  total +
                  1 +
                  Math.ceil(description.length / META_LINE_CHARACTERS) *
                      META_LINE_UNITS,
              TITLE_UNITS,
          );
}

export function spreadKinds(
    kinds: readonly PizzaKind[],
    count: number,
): number[][] {
    const filled = kinds.filter(({ units }) => units > 0);
    const columns = Array.from({ length: count }, (): FilledColumn => ({
        ids: new Set(),
        units: 0,
    }));
    for (const { id, units } of [...filled].sort(
        (one, other) => other.units - one.units,
    )) {
        const roomiest = columns.reduce((best, next) =>
            next.units < best.units ? next : best,
        );
        roomiest.ids.add(id);
        roomiest.units += units;
    }

    return columns
        .map(({ ids }) =>
            filled.map(({ id }) => id).filter((id) => ids.has(id)),
        )
        .filter((ids) => ids.length > 0);
}
