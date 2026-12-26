import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { CodeInput, type Received } from '@minomarkt/shared/shapes/answers';
import { Channel } from '@minomarkt/shared/values/people';

import { requireStaff } from '../../../../../../modules/staff/access/require-staff.ts';
import { readBody } from '../../../../../../workflows/settings/input.ts';
import { confirmStaffEmail } from '../../../../../../workflows/staff/confirm-staff-email.ts';

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<Received>,
): Promise<void> {
    const person = await requireStaff(scope, auth);
    const { code } = readBody(CodeInput, body);
    await confirmStaffEmail(scope).run({
        input: { channel: Channel.Dashboard, code, person },
    });
    response.json({ received: true });
}
