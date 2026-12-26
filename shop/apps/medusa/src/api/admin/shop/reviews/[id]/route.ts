import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import {
    type HandledReview,
    handleReview,
    HandleReviewInput,
} from '../../../../../workflows/customers/handle-review.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<HandledReview>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.ReviewHandle);
    response.json(
        await handleReview(
            scope,
            { channel: Channel.Dashboard, person },
            readBody(Id, params.id),
            readBody(HandleReviewInput, body),
        ),
    );
}
