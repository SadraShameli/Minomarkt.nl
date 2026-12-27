import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { HttpTypes } from '@medusajs/framework/types';
import { acceptInviteWorkflow } from '@medusajs/medusa/core-flows';
import { captureError } from '@minomarkt/observability/logger';
import * as z from 'zod';

import { throwUnauthorized } from '~/lib/session';
import { linkInvitedStaff } from '~/workflows/staff/link-invited-staff';
import { findInvitedAddress } from '~/workflows/staff/open-invitation';

const Invitation = z.object({ token: z.string().min(1) });

export const AUTHENTICATE = false;

export async function POST(
    {
        auth_context: auth,
        filterableFields,
        scope,
        validatedBody,
    }: AuthenticatedMedusaRequest<HttpTypes.AdminAcceptInvite>,
    response: MedusaResponse,
): Promise<void> {
    const invitation = Invitation.safeParse(filterableFields);
    if (auth.actor_id || !invitation.success) {
        return throwUnauthorized();
    }
    const email = await findInvitedAddress(
        scope,
        invitation.data.token,
        auth.auth_identity_id,
    ).catch(throwUnauthorized);
    if (email === null) {
        return throwUnauthorized();
    }
    const { result } = await acceptInviteWorkflow(scope)
        .run({
            input: {
                auth_identity_id: auth.auth_identity_id,
                invite_token: invitation.data.token,
                user: { ...validatedBody, email },
            },
        })
        .catch(throwUnauthorized);
    const [user] = result;
    if (user === undefined) {
        return throwUnauthorized();
    }
    try {
        await linkInvitedStaff(scope).run({ input: { userId: user.id } });
    } catch (error) {
        captureError(error);
    }
    response.json({ user });
}
