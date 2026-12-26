import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { AuthTypes } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { z } from 'zod';

import { throwProblem } from '../../../../../lib/problem.ts';

const NOT_FINISHED = 'pending';

export async function DELETE(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ mfa_factor: AuthTypes.AuthMfaDTO }>,
): Promise<void> {
    const id = z.string().min(1).parse(params.id);
    const service = scope.resolve(Modules.AUTH);
    const factor = await service.retrieveAuthMfa({
        auth_identity_id: auth.auth_identity_id,
        id,
    });
    if (factor.status !== NOT_FINISHED) {
        throwProblem(ProblemCode.NotAllowed, {});
    }
    response.json({ mfa_factor: await service.disableAuthMfa({ id }) });
}
