import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';

const MFA_ENABLED = 'enabled';

export async function hasSecondStep(
    scope: MedusaContainer,
    identityId: string,
): Promise<boolean> {
    const [factor] = await scope
        .resolve(Modules.AUTH)
        .listAuthMfa(
            { auth_identity_id: identityId, status: MFA_ENABLED },
            { select: ['id'], take: 1 },
        );
    return factor !== undefined;
}
