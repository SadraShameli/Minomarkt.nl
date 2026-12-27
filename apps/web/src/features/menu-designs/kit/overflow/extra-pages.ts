import type { Id } from '@minomarkt/shared/shapes/basics';

import type { ScreenFormat } from '~/features/menu-designs/format/screen-format';
import type { MenuCategory } from '~/features/menu-designs/menu/menu-data';
import type { MenuIndex } from '~/features/menu-designs/menu/menu-index';
import { sizeGroups } from '~/features/menu-designs/menu/menu-item';

import { type ExtraColumn, packColumns } from './pack-columns';

const NO_DRINKS: ReadonlySet<Id> = new Set();

export interface Placement {
    readonly boxedDishes: ReadonlySet<Id>;
    readonly placedCategories: ReadonlySet<Id>;
}

export interface ExtraPage {
    readonly categoryIds: readonly Id[];
    readonly columns: readonly ExtraColumn[];
}

interface ExtraPagesInput {
    readonly drinks?: ReadonlySet<Id>;
    readonly format: ScreenFormat;
    readonly menu: MenuIndex;
    readonly placement: Placement;
}

export function unplacedCategories(
    menu: MenuIndex,
    { boxedDishes, placedCategories }: Placement,
): MenuCategory[] {
    return menu.categories.filter(
        ({ id }) =>
            !placedCategories.has(id) &&
            menu.items([id], boxedDishes).length > 0,
    );
}

export function extraPages({
    drinks = NO_DRINKS,
    format: { extraPage },
    menu,
    placement,
}: ExtraPagesInput): ExtraPage[] {
    const { columns: columnsPerPage, rowsPerColumn } = extraPage;
    const columns = packColumns(
        unplacedCategories(menu, placement).map(({ id, name }) => ({
            categoryId: id,
            isContinued: false,
            isDrinks: drinks.has(id),
            items: sizeGroups(menu.items([id], placement.boxedDishes)).flatMap(
                ({ items }) => items,
            ),
            title: name,
        })),
        rowsPerColumn,
    );
    return Array.from(
        { length: Math.ceil(columns.length / columnsPerPage) },
        (_, page) => {
            const shown = columns.slice(
                page * columnsPerPage,
                (page + 1) * columnsPerPage,
            );
            return {
                categoryIds: [
                    ...new Set(
                        shown.flat().map(({ categoryId }) => categoryId),
                    ),
                ],
                columns: shown,
            };
        },
    );
}
