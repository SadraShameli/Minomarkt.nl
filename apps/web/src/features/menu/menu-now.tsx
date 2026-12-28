'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { createContext, type ReactNode, useContext } from 'react';

import { queryKeys } from '~/lib/query/query-keys';

import {
    dishWithNow,
    packageWithNow,
    type PresentMenu,
    windowDishWithNow,
} from './with-now';

const Present = createContext<null | PresentMenu>(null);

function menuNow(ids: readonly Id[]) {
    return queryOptions({
        queryFn: async ({ queryKey: [, , asked], signal }) => {
            const { askMenuNow } = await import('./ask-menu-now');
            return { asked, menu: await askMenuNow(asked, signal) };
        },
        queryKey: queryKeys.menuNow(ids),
        staleTime: 0,
    });
}

export function MenuNowPlace({
    children,
    ids,
}: {
    readonly children: ReactNode;
    readonly ids: readonly Id[];
}) {
    const { data = null } = useQuery(menuNow(ids));

    return <Present value={data}>{children}</Present>;
}

export function useDishNow<Shown extends { readonly id: Id }>(
    shown: Shown,
): Shown {
    return dishWithNow(shown, useContext(Present));
}

export function usePackageNow<Shown extends { readonly id: Id }>(
    shown: Shown,
): Shown {
    return packageWithNow(shown, useContext(Present));
}

export function useWindowDishesNow<
    Shown extends Pick<Dish, 'choiceGroups' | 'id'>,
>(shown: readonly Shown[]): Shown[] {
    const present = useContext(Present);
    return shown.map((dish) => windowDishWithNow(dish, present));
}
