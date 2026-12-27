import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Channel } from '@minomarkt/shared/values/people';
import * as z from 'zod';

import { readExactBody } from '~/api/read-exact-body';
import { cancelConfirmation } from '~/modules/staff/access/confirm';
import { requireStaff } from '~/modules/staff/access/require-staff';

const CancelInput = z.object({ code: z.string().min(1).max(200) });

export async function POST(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ success: true }>,
): Promise<void> {
    const person = await requireStaff(request.scope, request.auth_context);
    const { code } = await readExactBody(CancelInput, request.body);
    await cancelConfirmation(request.scope, person, code, Channel.Dashboard);
    response.json({ success: true });
}
