import type { Id } from '@minomarkt/shared/shapes/basics';

import type { MenuCategory } from '../../menu/menu-data';
import type { MenuIndex } from '../../menu/menu-index';
import type { MenuItem } from '../../menu/menu-item';

export interface CardSection {
    readonly category: MenuCategory;
    readonly isContinued: boolean;
    readonly items: readonly MenuItem[];
}

export function sectionsOf(
    menu: MenuIndex,
    categoryIds: readonly Id[],
): CardSection[] {
    return menu
        .categoriesById(categoryIds)
        .map((category) => ({
            category,
            isContinued: false,
            items: menu.items([category.id]),
        }))
        .filter(({ items }) => items.length > 0);
}
