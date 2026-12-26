import type { AuthenticatedMedusaRequest } from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';
import { pointToCancelButton } from '../../../../../workflows/staff-orders/confirm-cancel.ts';

export async function POST({
    auth_context: auth,
    params,
    scope,
}: AuthenticatedMedusaRequest): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.OrderCancel);
    await pointToCancelButton(
        scope,
        { channel: Channel.Dashboard, person },
        readBody(Id, params.id),
    );
}
