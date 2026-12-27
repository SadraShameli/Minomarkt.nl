import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { actorOf } from '~/modules/staff/access/log';
import { requireStaff } from '~/modules/staff/access/require-staff';
import { delayOrder } from '~/workflows/orders/delay-order';
import { readBody } from '~/workflows/settings/input';
import { findRecord } from '~/workflows/staff-orders/read/find-record';
import { readOrder } from '~/workflows/staff-orders/read/read-order';
import { DelayBody } from '~/workflows/staff-orders/staff-steps';

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<OrderForStaff & { readonly isTold: boolean }>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.OrderDelay);
    const asked = readBody(DelayBody, body);
    const { order_id: orderId } = await findRecord(
        scope,
        readBody(Id, params.id),
    );
    const { result } = await delayOrder(scope).run({
        input: {
            ...asked,
            actor: actorOf(person),
            channel: Channel.Dashboard,
            orderId,
        },
    });
    response.json({
        ...(await readOrder(scope, orderId)),
        isTold: result.isTold,
    });
}
