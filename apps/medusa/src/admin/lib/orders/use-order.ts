import { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { useQuery } from '@tanstack/react-query';

import { readFromShop, repeatOf } from '~/admin/components/access/read-shop';

import { type ASKS_AGAIN, LIVE_QUERY } from '../fresh.ts';
import { ORDER_ADDRESSES } from './api.ts';
import { ORDER_KEYS } from './query-keys.ts';

const FRESH_FOR_MS = 5000;

export function useOrder(orderId: string, asking?: typeof ASKS_AGAIN) {
    return useQuery({
        queryFn: (context) =>
            readFromShop(
                ORDER_ADDRESSES.order(orderId),
                OrderForStaff,
                repeatOf(context),
            ),
        queryKey: ORDER_KEYS.order(orderId),
        refetchOnWindowFocus: false,
        ...asking,
        ...LIVE_QUERY,
        staleTime: FRESH_FOR_MS,
    });
}
