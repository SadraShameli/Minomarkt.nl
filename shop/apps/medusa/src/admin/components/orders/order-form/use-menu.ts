import { useQuery } from '@tanstack/react-query';

import { OrderMenu } from '../../../../workflows/staff-orders/shapes.ts';
import { ORDER_ADDRESSES } from '../../../lib/orders/api.ts';
import { ORDER_KEYS } from '../../../lib/orders/query-keys.ts';
import { readOrders } from '../../../lib/orders/read.ts';

export function useMenu() {
    return useQuery({
        queryFn: () => readOrders(ORDER_ADDRESSES.menu, OrderMenu),
        queryKey: ORDER_KEYS.menu,
        refetchOnWindowFocus: false,
    });
}
