import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { actorOf } from '../../../../../../modules/staff/access/log.ts';
import { requireStaff } from '../../../../../../modules/staff/access/require-staff.ts';
import { readBody } from '../../../../../../workflows/settings/input.ts';
import { findRecord } from '../../../../../../workflows/staff-orders/read/find-record.ts';
import { readOrder } from '../../../../../../workflows/staff-orders/read/read-order.ts';
import {
    StepBody,
    takeStep,
} from '../../../../../../workflows/staff-orders/staff-steps.ts';

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<OrderForStaff>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.OrderStep);
    const { to, ...asked } = readBody(StepBody, body);
    const { order_id: orderId } = await findRecord(
        scope,
        readBody(Id, params.id),
    );
    await takeStep(scope, to, {
        ...asked,
        actor: actorOf(person),
        channel: Channel.Dashboard,
        orderId,
    });
    response.json(await readOrder(scope, orderId));
}
