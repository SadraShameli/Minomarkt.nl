import type { ScreenFormat } from '~/scripts/menu-book-tv/format';
import type { MenuIndex } from '~/scripts/menu-book-tv/menu';
import type { CategoryPlacement } from '~/scripts/menu-book-tv/variants/LayoutConfig';

import { MenuItem } from '~/scripts/menu-book-tv/menu';

import type { OverflowPage } from './OverflowPage';
import type { OverflowSection } from './OverflowSection';

import { packColumns } from './packColumns';
import { unplacedCategories } from './unplacedCategories';

export function overflowPages(
    menu: MenuIndex,
    placement: CategoryPlacement,
    format: ScreenFormat,
    compact: ReadonlySet<number> = new Set(),
): OverflowPage[] {
    const sections: OverflowSection[] = unplacedCategories(menu, placement).map(
        (category) => ({
            categoryId: category.id,
            compact: compact.has(category.id),
            continued: false,
            title: category.name,
            items: MenuItem.sizeGroups(
                menu.items([category.id], placement.boxedProducts),
            ).flatMap(({ items }) => items),
        }),
    );

    const { columns, columnUnits } = format.overflow;
    const packed = packColumns(sections, columnUnits);
    const pages: OverflowPage[] = [];
    for (let start = 0; start < packed.length; start += columns) {
        const pageColumns = packed.slice(start, start + columns);
        pages.push({
            categoryIds: Array.from(
                new Set(
                    pageColumns.flatMap((column) =>
                        column.map((section) => section.categoryId),
                    ),
                ),
            ),
            columns: pageColumns,
        });
    }

    return pages;
}
