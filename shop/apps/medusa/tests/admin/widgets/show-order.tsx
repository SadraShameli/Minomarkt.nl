import type {
    AdminOrder,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import type { ComponentType } from 'react';
import { vi } from 'vitest';

import { assembleOrder } from '~/workflows/staff-orders/read/read-order';
import { inventFacts } from '@minomarkt/medusa/tests/workflows/staff-orders/invent-facts';
import { showInDashboard } from '../components/orders/pretend-dashboard.tsx';

type Widget = ComponentType<DetailWidgetProps<AdminOrder>>;

export function showOrder(
    widgets: readonly Widget[],
    changes: Partial<OrderForStaff> = {},
) {
    const ask = vi.fn(async (_address: string, _options?: RequestInit) =>
        Response.json({ ...assembleOrder(inventFacts()), ...changes }),
    );
    vi.stubGlobal('fetch', ask);
    const data = { id: 'order_invented' } as AdminOrder;
    showInDashboard(
        widgets.map((Part, place) => <Part data={data} key={place} />),
    );
    return ask;
}
