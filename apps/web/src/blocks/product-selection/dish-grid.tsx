'use client';

import { ListName } from '@minomarkt/shared/values/measuring';
import type { DepositMode } from '@minomarkt/shared/values/order';

import { DishCard } from '~/features/menu/dish-card';
import { MenuNowPlace } from '~/features/menu/menu-now';
import type { ShownDish } from '~/features/menu/shown-dish';

export function DishGrid({
    depositMode,
    dishes,
}: {
    readonly depositMode: DepositMode;
    readonly dishes: readonly ShownDish[];
}) {
    return (
        <MenuNowPlace>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,var(--spacing-size-190-220)),1fr))] gap-[11px] desktop:gap-4">
                {dishes.map((dish) => (
                    <li className="min-w-0" key={dish.id}>
                        <DishCard
                            depositMode={depositMode}
                            dish={dish}
                            listName={ListName.ProductSelection}
                        />
                    </li>
                ))}
            </ul>
        </MenuNowPlace>
    );
}
