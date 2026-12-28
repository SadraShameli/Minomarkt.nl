'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Dish, DishCardNow } from '@minomarkt/shared/shapes/catalogue';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { createContext, type ReactNode, useContext } from 'react';

import { queryKeys } from '~/lib/query/query-keys';

import {
    dishNow,
    dishWithNow,
    isOfNow,
    packageWithNow,
    type PresentAnswer,
    windowDishWithNow,
} from './with-now';

const Present = createContext<readonly PresentAnswer[]>([]);

const menuNow = queryOptions({
    queryFn: async ({ signal }) => {
        const { askMenuNow } = await import('./ask-menu-now');
        return { asked: null, ...(await askMenuNow(signal)) };
    },
    queryKey: queryKeys.menuNow,
    staleTime: 0,
});

function itemsNow(ids: readonly Id[]) {
    return queryOptions({
        queryFn: async ({ queryKey, signal }) => {
            const asked = queryKey[3];
            const { askItemsNow } = await import('./ask-menu-now');
            return { asked, ...(await askItemsNow(asked, signal)) };
        },
        queryKey: queryKeys.itemsNow(ids),
        staleTime: 0,
    });
}

export function MenuNowPlace({ children }: { readonly children: ReactNode }) {
    const { data } = useQuery(menuNow);

    return (
        <Present value={data === undefined ? [] : [data]}>{children}</Present>
    );
}

export function ItemsNowPlace({
    children,
    ids,
}: {
    readonly children: ReactNode;
    readonly ids: readonly Id[];
}) {
    const around = useContext(Present);
    const { data } = useQuery(itemsNow(ids));

    return (
        <Present value={data === undefined ? around : [data, ...around]}>
            {children}
        </Present>
    );
}

export function useCardNow(id: Id): DishCardNow | null | undefined {
    return dishNow(id, useContext(Present));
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

export function useIsPriceOfNow(id: Id): boolean {
    return isOfNow({ id }, useContext(Present));
}

export function useWindowDishesNow<
    Shown extends Pick<Dish, 'choiceGroups' | 'id'>,
>(shown: readonly Shown[]): Shown[] {
    const present = useContext(Present);
    return shown.map((dish) => windowDishWithNow(dish, present));
}
