import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';
import {
    AskedOrder,
    startEntryPreview,
} from '../../../../../workflows/staff-orders/confirm-enter.ts';
import type { EnteredPreview } from '../../../../../workflows/staff-orders/shapes.ts';

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<EnteredPreview>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.OrderEnter);
    response.json(
        await startEntryPreview(
            scope,
            { channel: Channel.Dashboard, person },
            readBody(AskedOrder, body),
        ),
    );
}
