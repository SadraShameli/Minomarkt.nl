import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';

import { requireStaff } from '~/modules/staff/access/require-staff';
import {
    type FoundReviews,
    readReviews,
    ReviewQuestion,
} from '~/workflows/customers/read/reviews';
import { readBody } from '~/workflows/settings/input';

export async function GET(
    { auth_context: auth, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<FoundReviews>,
): Promise<void> {
    await requireStaff(scope, auth);
    response.json(await readReviews(scope, readBody(ReviewQuestion, query)));
}
