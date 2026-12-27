import { useQuery } from '@tanstack/react-query';

import { ORDER_ADDRESSES } from '~/admin/lib/orders/api';
import { ORDER_KEYS } from '~/admin/lib/orders/query-keys';
import { readOrders } from '~/admin/lib/orders/read';
import { OrderMenu } from '~/workflows/staff-orders/shapes';

export function useMenu() {
    return useQuery({
        queryFn: () => readOrders(ORDER_ADDRESSES.menu, OrderMenu),
        queryKey: ORDER_KEYS.menu,
        refetchOnWindowFocus: false,
    });
}
