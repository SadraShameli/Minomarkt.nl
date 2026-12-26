import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';
import {
    type CancelAnswer,
    CancelManyBody,
    startCancellingMany,
} from '../../../../../workflows/staff-orders/confirm-cancel.ts';

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<CancelAnswer[]>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.OrderCancelMany);
    response.json(
        await startCancellingMany(
            scope,
            { channel: Channel.Dashboard, person },
            readBody(CancelManyBody, body),
        ),
    );
}
