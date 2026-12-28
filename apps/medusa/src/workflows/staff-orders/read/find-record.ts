import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';

import { throwProblem } from '~/lib/problem';
import type { OrderRow } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';

const VISIBLE_NUMBER = /^\d{1,9}$/;

export async function findRecord(
    scope: MedusaContainer,
    idOrNumber: string,
): Promise<OrderRow> {
    const [record] = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            VISIBLE_NUMBER.test(idOrNumber)
                ? { visible_number: Number(idOrNumber) }
                : { order_id: idOrNumber },
            { take: 1 },
        );
    return record ?? throwProblem(ProblemCode.NotFound, {});
}
