import type { Id } from '@minomarkt/shared/shapes/basics';

import type { MenuItem } from '~/features/menu-designs/menu/menu-item';
import { rowsOfList } from '~/features/menu-designs/menu/sections';

const ROWS = { lettersPerLine: 68, textLine: 0.8, title: 1.6 };

export interface PizzaKind {
    readonly id: Id;
    readonly rows: number;
}

interface FilledColumn {
    readonly ids: Set<Id>;
    rows: number;
}

export function rowsOfKind(items: readonly MenuItem[]): number {
    return items.length === 0 ? 0 : rowsOfList(items, ROWS);
}

export function spreadKinds(
    kinds: readonly PizzaKind[],
    count: number,
): Id[][] {
    const filled = kinds.filter(({ rows }) => rows > 0);
    const columns = Array.from({ length: count }, (): FilledColumn => ({
        ids: new Set(),
        rows: 0,
    }));
    for (const { id, rows } of filled.toSorted(
        (one, other) => other.rows - one.rows,
    )) {
        const roomiest = columns.reduce((best, next) =>
            next.rows < best.rows ? next : best,
        );
        roomiest.ids.add(id);
        roomiest.rows += rows;
    }
    return columns
        .map(({ ids }) =>
            filled.map(({ id }) => id).filter((id) => ids.has(id)),
        )
        .filter((ids) => ids.length > 0);
}
