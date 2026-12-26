import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';
import {
    OrderPassBody,
    type OrderPassLink,
    startOrderPass,
} from '../../../../../workflows/system/make-order-pass.ts';

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<OrderPassLink>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.OrderingPass);
    response
        .set('cache-control', 'no-store')
        .json(
            await startOrderPass(
                scope,
                person,
                readBody(OrderPassBody, body ?? {}),
            ),
        );
}
