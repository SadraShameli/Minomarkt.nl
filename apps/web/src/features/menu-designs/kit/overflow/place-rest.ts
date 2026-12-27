import type { Id } from '@minomarkt/shared/shapes/basics';

import type { MenuIndex } from '~/features/menu-designs/menu/menu-index';
import { rowsOfList } from '~/features/menu-designs/menu/sections';

import { type Placement, unplacedCategories } from './extra-pages';

const ROWS = { lettersPerLine: 72, textLine: 0.85, title: 1.6 };

export function placeRest<Name extends string>(
    menu: MenuIndex,
    chosen: Readonly<Record<Name, readonly Id[]>>,
    placement: Placement,
): Record<Name, readonly Id[]> {
    const rowsOf = (id: Id): number => rowsOfList(menu.items([id]), ROWS);
    const names = Object.keys(chosen) as Name[];
    const columns = names.map((name) => ({
        ids: [...chosen[name]],
        name,
        rows: chosen[name].reduce((rows, id) => rows + rowsOf(id), 0),
    }));
    for (const { id } of unplacedCategories(menu, placement)) {
        const emptiest = columns.reduce((best, next) =>
            next.rows < best.rows ? next : best,
        );
        emptiest.ids.push(id);
        emptiest.rows += rowsOf(id);
    }
    return Object.fromEntries(
        columns.map(({ ids, name }): [Name, readonly Id[]] => [name, ids]),
    ) as Record<Name, readonly Id[]>;
}
