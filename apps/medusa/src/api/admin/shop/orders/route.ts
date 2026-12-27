import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { PlacedOrder } from '@minomarkt/shared/shapes/order';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '~/modules/staff/access/require-staff';
import { readBody } from '~/workflows/settings/input';
import {
    EnterBody,
    startEntering,
} from '~/workflows/staff-orders/confirm-enter';

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<PlacedOrder>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.OrderEnter);
    response.json(
        await startEntering(
            scope,
            { channel: Channel.Dashboard, person },
            readBody(EnterBody, body),
        ),
    );
}
