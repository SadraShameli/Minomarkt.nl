import {
    type MenuItem,
    sizeGroups,
} from '~/features/menu-designs/menu/menu-item';
import { cn } from '~/lib/utils';

import { ItemRow } from './item-row';
import { SizeHeader } from './size-header';

interface ItemListProps {
    readonly columns?: readonly string[];
    readonly fillsColumn?: boolean;
    readonly isLarge?: boolean;
    readonly items: readonly MenuItem[];
}

export function ItemList({
    columns = [],
    fillsColumn = false,
    isLarge = false,
    items,
}: ItemListProps) {
    return (
        <div
            className={cn(
                'flex flex-col',
                fillsColumn && 'flex-[1_1_0%] justify-between',
            )}
        >
            {items.map((item) => (
                <ItemRow
                    columns={columns}
                    isLarge={isLarge}
                    item={item}
                    key={item.id}
                />
            ))}
        </div>
    );
}

export function GroupedItems({
    items,
}: {
    readonly items: readonly MenuItem[];
}) {
    return sizeGroups(items).map(({ columns, items: grouped }) => (
        <div
            className="[&+&]:mt-[calc(16*var(--kit-fit-unit))]"
            data-slot="item-group"
            key={columns.join('|')}
        >
            {columns.length > 0 && <SizeHeader columns={columns} hasLine />}
            <ItemList columns={columns} items={grouped} />
        </div>
    ));
}
