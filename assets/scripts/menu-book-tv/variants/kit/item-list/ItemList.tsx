import clsx from 'clsx';

import type { MenuItem } from '~/scripts/menu-book-tv/menu';

import { ItemVariant } from '~/scripts/menu-book-tv/variants/kit/item/ItemVariant';
import { MenuItemRow } from '~/scripts/menu-book-tv/variants/kit/item/MenuItemRow';

export function ItemList({
    columns = [],
    fill = false,
    items,
    variant = ItemVariant.Regular,
}: {
    columns?: readonly string[];
    fill?: boolean;
    items: readonly MenuItem[];
    variant?: ItemVariant;
}) {
    return (
        <div
            className={clsx(
                'mino-tv-item-list',
                fill && 'mino-tv-item-list--fill',
            )}
        >
            {items.map((item) => (
                <MenuItemRow
                    columns={columns}
                    item={item}
                    key={item.id}
                    variant={variant}
                />
            ))}
        </div>
    );
}
