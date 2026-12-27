import type { Id } from '@minomarkt/shared/shapes/basics';
import type { ReactNode } from 'react';

import type { MenuIndex } from '~/features/menu-designs/menu/menu-index';
import { sizeGroups } from '~/features/menu-designs/menu/menu-item';

import { ItemList } from './item-list';
import { SizeHeader } from './size-header';

interface CategoryGroupsProps {
    readonly afterFirst?: ReactNode | undefined;
    readonly categoryIds: readonly Id[];
    readonly excluded: ReadonlySet<Id>;
    readonly hiddenName?: string;
    readonly isLarge?: boolean;
    readonly menu: MenuIndex;
}

export function CategoryGroups({
    afterFirst,
    categoryIds,
    excluded,
    hiddenName = '',
    isLarge = false,
    menu,
}: CategoryGroupsProps) {
    const groups = menu
        .categoriesById(categoryIds)
        .map(({ id, name }) => ({
            id,
            name: name === hiddenName ? '' : name,
            sizes: sizeGroups(menu.items([id], excluded)),
        }))
        .filter(({ sizes }) => sizes.length > 0);

    return (
        <div
            className="flex flex-col gap-[calc(var(--kit-category-gap,calc(32*var(--kit-unit)))*var(--kit-fit,1))]"
            data-slot="category-groups"
        >
            {groups.map(({ id, name, sizes }, place) => (
                <div
                    className="flex flex-col"
                    data-slot="category-group"
                    key={id}
                >
                    {sizes.map(({ columns, items }, index) => {
                        const isFirst = index === 0;
                        const title = isFirst ? name : '';
                        return (
                            <div key={columns.join('|')}>
                                {(title !== '' || columns.length > 0) && (
                                    <SizeHeader
                                        columns={columns}
                                        hasLine={!isFirst}
                                    >
                                        {title !== '' && (
                                            <span
                                                className="text-[length:max(var(--kit-letter-min),calc(var(--kit-kind-size,24px)*var(--kit-fit,1)*var(--kit-scale,1)))] font-bold text-kit-heading"
                                                data-slot="category-name"
                                            >
                                                {title}
                                            </span>
                                        )}
                                    </SizeHeader>
                                )}
                                <ItemList
                                    columns={columns}
                                    isLarge={isLarge}
                                    items={items}
                                />
                            </div>
                        );
                    })}
                    {place === 0 && afterFirst}
                </div>
            ))}
            {groups.length === 0 && afterFirst}
        </div>
    );
}
