import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';

import { requireStaff } from '~/modules/staff/access/require-staff';
import { openRequest } from '~/workflows/requests/handle-request';

export async function POST(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ readonly read: true }>,
): Promise<void> {
    const person = await requireStaff(scope, auth);
    await openRequest(scope, person, params.id ?? '');
    response.json({ read: true });
}
