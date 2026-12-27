import { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { type ASKS_AGAIN, LIVE_QUERY } from '../fresh.ts';
import { ORDER_ADDRESSES } from './api.ts';
import { ORDER_KEYS } from './query-keys.ts';
import { readOrders } from './read.ts';

const FRESH_FOR_MS = 5000;

export function useOrder(
    orderId: string,
    asking: typeof ASKS_AGAIN | undefined = undefined,
) {
    const client = useQueryClient();
    const queryKey = ORDER_KEYS.order(orderId);
    return useQuery({
        queryFn: () =>
            readOrders(
                ORDER_ADDRESSES.order(orderId),
                OrderForStaff,
                client.getQueryData(queryKey) !== undefined,
            ),
        queryKey,
        refetchOnWindowFocus: false,
        ...asking,
        ...LIVE_QUERY,
        staleTime: FRESH_FOR_MS,
    });
}
