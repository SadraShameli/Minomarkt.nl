import type { MenuIndex } from '~/scripts/menu-book-tv/menu';
import type { MenuSubsection } from '~/scripts/menu-book-tv/types';
import type { CategoryPlacement } from '~/scripts/menu-book-tv/variants/LayoutConfig';

export function unplacedCategories(
    menu: MenuIndex,
    { boxedProducts, placedCategories }: CategoryPlacement,
): MenuSubsection[] {
    return menu.filledCategories.filter(
        ({ id }) =>
            !placedCategories.has(id) &&
            menu.items([id], boxedProducts).length > 0,
    );
}
