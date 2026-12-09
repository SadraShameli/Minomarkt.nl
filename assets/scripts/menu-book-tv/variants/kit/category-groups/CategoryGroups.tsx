import type { ReactNode } from 'react';

import type { MenuIndex, SizeGroup } from '~/scripts/menu-book-tv/menu';

import { MenuItem } from '~/scripts/menu-book-tv/menu';
import { ItemList } from '~/scripts/menu-book-tv/variants/kit/item-list/ItemList';
import { ItemVariant } from '~/scripts/menu-book-tv/variants/kit/item/ItemVariant';
import { SizeHeader } from '~/scripts/menu-book-tv/variants/kit/sizes/SizeHeader';

export function CategoryGroups({
    afterFirst,
    categoryIds,
    excluded,
    hiddenLabel = '',
    itemsOf,
    menu,
    variant = ItemVariant.Regular,
}: {
    afterFirst?: ReactNode;
    categoryIds: readonly number[];
    excluded: ReadonlySet<number>;
    hiddenLabel?: string;
    itemsOf?: (categoryId: number) => MenuItem[];
    menu: MenuIndex;
    variant?: ItemVariant;
}) {
    const groups = menu
        .categoriesById(categoryIds)
        .map((category) => ({
            category,
            items: itemsOf
                ? itemsOf(category.id)
                : menu.items([category.id], excluded),
        }))
        .filter((group) => group.items.length > 0);

    return (
        <div className="mino-tv-category-groups">
            {groups.map(({ category, items }, index) => {
                const [first, ...rest] = MenuItem.sizeGroups(items);
                const columns = first?.columns ?? [];
                const label =
                    category.name === hiddenLabel ? '' : category.name;
                const list = (group: SizeGroup) => (
                    <ItemList
                        columns={group.columns}
                        items={group.items}
                        variant={variant}
                    />
                );

                return (
                    <div
                        className="mino-tv-category-groups__group"
                        key={category.id}
                    >
                        {(label !== '' || columns.length > 0) && (
                            <SizeHeader columns={columns}>
                                {label !== '' && (
                                    <span className="mino-tv-category-groups__label">
                                        {label}
                                    </span>
                                )}
                            </SizeHeader>
                        )}
                        {first && list(first)}
                        {rest.map((group) => (
                            <div key={group.columns.join('|')}>
                                {group.columns.length > 0 && (
                                    <SizeHeader columns={group.columns} ruled />
                                )}
                                {list(group)}
                            </div>
                        ))}
                        {index === 0 && afterFirst}
                    </div>
                );
            })}
        </div>
    );
}
