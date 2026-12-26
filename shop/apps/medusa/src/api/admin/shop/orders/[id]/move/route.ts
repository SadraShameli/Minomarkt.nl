import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../../modules/staff/access/require-staff.ts';
import { readBody } from '../../../../../../workflows/settings/input.ts';
import {
    MoveBody,
    moveWithQuestion,
} from '../../../../../../workflows/staff-orders/move-with-question.ts';
import { findRecord } from '../../../../../../workflows/staff-orders/read/find-record.ts';
import { readOrder } from '../../../../../../workflows/staff-orders/read/read-order.ts';

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<OrderForStaff>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.OrderMove);
    const asked = readBody(MoveBody, body);
    const { order_id: orderId } = await findRecord(
        scope,
        readBody(Id, params.id),
    );
    await moveWithQuestion(
        scope,
        { channel: Channel.Dashboard, person },
        orderId,
        asked,
    );
    response.json(await readOrder(scope, orderId));
}
