import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { POST as registerAtMedusa } from '@medusajs/medusa/api/auth/[actor_type]/[auth_provider]/register/route';
import { z } from 'zod';

import { throwUnauthorized } from '../../../../../lib/session.ts';
import {
    dropLoosePasswords,
    PASSWORD_PROVIDER,
} from '../../../../../workflows/account/password-identity.ts';
import { isInvited } from '../../../../../workflows/staff/open-invitation.ts';

const Registration = z.object({
    email: z.string().trim().toLowerCase().min(1),
    password: z.string().min(1),
});

export async function POST(
    request: MedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const wanted = Registration.safeParse(request.body);
    if (
        !wanted.success ||
        !(await isInvited(request.scope, wanted.data.email))
    ) {
        return throwUnauthorized();
    }
    await dropLoosePasswords(request.scope, wanted.data.email);
    request.body = wanted.data;
    request.params = { actor_type: 'user', auth_provider: PASSWORD_PROVIDER };
    await registerAtMedusa(request, response);
}
