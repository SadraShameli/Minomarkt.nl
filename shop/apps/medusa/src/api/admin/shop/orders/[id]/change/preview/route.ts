import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { ChangePreview } from '@minomarkt/shared/shapes/refund';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../../../modules/staff/access/require-staff.ts';
import { readBody } from '../../../../../../../workflows/settings/input.ts';
import {
    PreviewChangeBody,
    startChangePreview,
} from '../../../../../../../workflows/staff-orders/confirm-change.ts';

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<ChangePreview>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.OrderChange);
    response.json(
        await startChangePreview(
            scope,
            { channel: Channel.Dashboard, person },
            readBody(Id, params.id),
            readBody(PreviewChangeBody, body),
        ),
    );
}
