'use client';

import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import { FilterName } from '@minomarkt/shared/values/measuring';
import { useEffect, useEffectEvent, useRef } from 'react';

import {
    dishItem,
    measureFilterMenu,
    measureViewItem,
    startListsAgain,
} from '~/features/measuring';

import { priceNow } from './dish-price';

export type MeasuredFilters = Partial<
    Readonly<Record<FilterName, readonly string[]>>
>;

interface MeasureViewedDishProps {
    readonly dish: Pick<
        DishCard,
        'googleId' | 'googleName' | 'name' | 'offer' | 'priceCents'
    >;
}

interface MeasureResultsProps {
    readonly filters: MeasuredFilters;
    readonly results: string;
}

export function MeasureViewedDish({ dish }: MeasureViewedDishProps) {
    const measure = useEffectEvent(() => {
        if (priceNow(dish) !== null) {
            measureViewItem(dishItem(dish));
        }
    });

    useEffect(() => {
        measure();
    }, [dish.googleId]);

    return null;
}

function changedValues(
    name: FilterName,
    before: readonly string[],
    chosen: readonly string[],
): readonly string[] {
    if (name === FilterName.MenuLabel) {
        return chosen.filter((value) => !before.includes(value));
    }
    return before.join(',') === chosen.join(',') ? [] : chosen;
}

export function MeasureResults({ filters, results }: MeasureResultsProps) {
    const before = useRef(filters);
    const shown = useRef(results);

    useEffect(() => {
        const earlier = before.current;
        before.current = filters;
        for (const name of Object.values(FilterName)) {
            measureFilterMenu(
                name,
                changedValues(name, earlier[name] ?? [], filters[name] ?? []),
            );
        }
    }, [filters]);

    useEffect(() => {
        if (shown.current !== results) {
            shown.current = results;
            startListsAgain();
        }
    }, [results]);

    return null;
}
