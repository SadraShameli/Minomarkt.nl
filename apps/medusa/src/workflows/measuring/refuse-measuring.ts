import type { MedusaContainer } from '@medusajs/framework/types';
import { VisitorNumber } from '@minomarkt/shared/shapes/refusals';

import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { inBatches, ONE_BATCH } from '~/workflows/running/clean-up/batches';

export async function forgetVisitorNumber(
    scope: MedusaContainer,
    clientId: string,
): Promise<void> {
    if (!VisitorNumber.safeParse(clientId).success) {
        return;
    }
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    await inBatches(
        () => orders.listOrderRecords({ measuring: { clientId } }, ONE_BATCH),
        (ids) =>
            orders.updateOrderRecords({
                data: { measuring: null },
                selector: { id: ids },
            }),
    );
}
