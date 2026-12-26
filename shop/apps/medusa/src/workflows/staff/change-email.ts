import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';

import { throwProblem } from '../../lib/problem.ts';
import { staffOf } from './staff-rules.ts';

export const PASSWORD_PROVIDER = 'emailpass';

export interface StaffEmail {
    readonly email: string;
    readonly staffId: string;
    readonly userId: string;
}

export async function readIdentity(scope: MedusaContainer, userId: string) {
    const [identity] = await scope
        .resolve(Modules.AUTH)
        .listAuthIdentities(
            { app_metadata: { user_id: userId } },
            { relations: ['provider_identities'], take: 1 },
        );
    return identity ?? throwProblem(ProblemCode.NotFound, {});
}

export async function writeStaffEmail(
    scope: MedusaContainer,
    { email, staffId, userId }: StaffEmail,
): Promise<void> {
    const { provider_identities: ways = [] } = await readIdentity(
        scope,
        userId,
    );
    const auth = scope.resolve(Modules.AUTH);
    await auth.updateProviderIdentities(
        ways
            .filter(({ provider }) => provider === PASSWORD_PROVIDER)
            .map(({ id }) => ({ entity_id: email, id })),
    );
    await scope.resolve(Modules.USER).updateUsers({ email, id: userId });
    await staffOf(scope).updateStaffMembers({ email, id: staffId });
}
