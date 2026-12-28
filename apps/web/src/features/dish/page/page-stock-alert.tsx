'use client';

import { DishAvailability } from '@minomarkt/shared/values/catalogue';

import { StockAlert } from '~/features/dish/on-demand';
import { useDishNow } from '~/features/menu';

import type { PageDish } from './page-dish';

export function PageStockAlert({
    dish: shown,
}: {
    readonly dish: Pick<PageDish, 'availability' | 'id'>;
}) {
    const dish = useDishNow(shown);

    return dish.availability === DishAvailability.SoldOut ? (
        <div className="mt-5 max-w-[30em]">
            <StockAlert dish={dish} isEnabled />
        </div>
    ) : null;
}
