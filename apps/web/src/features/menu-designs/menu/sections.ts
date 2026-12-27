import type { Id } from '@minomarkt/shared/shapes/basics';

import type { MenuCategory } from './menu-data';
import type { MenuIndex } from './menu-index';
import type { MenuItem } from './menu-item';

export interface Section {
    readonly category: MenuCategory;
    readonly items: readonly MenuItem[];
}

interface RowSizes {
    readonly lettersPerLine: number;
    readonly textLine: number;
    readonly title: number;
}

export function sectionsOf(
    menu: MenuIndex,
    categoryIds: readonly Id[],
): Section[] {
    return menu
        .categoriesById(categoryIds)
        .map((category) => ({ category, items: menu.items([category.id]) }))
        .filter(({ items }) => items.length > 0);
}

export function rowsOfList(
    items: readonly MenuItem[],
    { lettersPerLine, textLine, title }: RowSizes,
): number {
    return items.reduce(
        (rows, { description }) =>
            rows +
            1 +
            Math.ceil(description.length / lettersPerLine) * textLine,
        title,
    );
}
