import { useQuery } from '@tanstack/react-query';

import { readFromShop } from '~/admin/components/access/read-shop';
import { ORDER_ADDRESSES } from '~/admin/lib/orders/api';
import { ORDER_KEYS } from '~/admin/lib/orders/query-keys';
import { OrderMenu } from '~/workflows/staff-orders/shapes';

export function useMenu() {
    return useQuery({
        queryFn: () => readFromShop(ORDER_ADDRESSES.menu, OrderMenu),
        queryKey: ORDER_KEYS.menu,
        refetchOnWindowFocus: false,
    });
}
