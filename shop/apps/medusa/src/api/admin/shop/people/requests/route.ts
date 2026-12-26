import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import {
    type FoundPrivacyRequests,
    readPrivacyRequests,
} from '../../../../../workflows/customers/read/privacy-requests.ts';
import { PageQuestion } from '../../../../../workflows/customers/staff-act.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';

export async function GET(
    { auth_context: auth, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<FoundPrivacyRequests>,
): Promise<void> {
    await requireStaff(scope, auth);
    const { page } = readBody(PageQuestion, query);
    response.json(await readPrivacyRequests(scope, page));
}
