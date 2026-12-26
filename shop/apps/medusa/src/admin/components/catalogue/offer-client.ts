import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import {
    DishPriceHistory,
    OfferForOwner,
} from '../../../workflows/catalogue/offer-shapes.ts';
import { readFromShop } from './catalogue-client.ts';

const Offers = z.object({ offers: z.array(OfferForOwner) });

const Histories = z.object({ dishes: z.array(DishPriceHistory) });

function keyOfList(listId: string, part: string) {
    return ['price-lists', 'detail', listId, 'shop', part] as const;
}

function questionOf(listId: string): URLSearchParams {
    return new URLSearchParams({ list: listId });
}

export function useOffersOfList(listId: string) {
    return useQuery({
        queryFn: async () =>
            (
                await readFromShop(
                    `/admin/shop/offers?${questionOf(listId)}`,
                    Offers,
                )
            ).offers,
        queryKey: keyOfList(listId, 'offers'),
        staleTime: 0,
    });
}

export function usePriceHistory(listId: string) {
    return useQuery({
        queryFn: async () =>
            (
                await readFromShop(
                    `/admin/shop/price-history?${questionOf(listId)}`,
                    Histories,
                )
            ).dishes,
        queryKey: keyOfList(listId, 'history'),
        staleTime: 0,
    });
}
