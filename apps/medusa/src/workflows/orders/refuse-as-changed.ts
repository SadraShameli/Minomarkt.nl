import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';

import { throwProblem } from '~/lib/problem';
import { readLastChange } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';

import { readStateOfNow } from '../place/change-state.ts';

export async function refuseAsChanged(
    scope: MedusaContainer,
    orderId: string,
    code:
        | typeof ProblemCode.AlreadyDone
        | typeof ProblemCode.ChangedMeanwhile = ProblemCode.ChangedMeanwhile,
): Promise<never> {
    const last = await readLastChange(
        scope.resolve<OrdersService>(ORDERS_MODULE),
        orderId,
    );
    return throwProblem(
        code,
        await readStateOfNow(scope, last?.to_state ?? null, last),
    );
}
