import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { RefundPreview } from '@minomarkt/shared/shapes/refund';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../../../modules/staff/access/require-staff.ts';
import { readBody } from '../../../../../../../workflows/settings/input.ts';
import {
    PreviewBody,
    startPreview,
} from '../../../../../../../workflows/staff-orders/confirm-refund.ts';

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<RefundPreview>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.OrderRefund);
    response.json(
        await startPreview(
            scope,
            { channel: Channel.Dashboard, person },
            readBody(Id, params.id),
            readBody(PreviewBody, body),
        ),
    );
}
