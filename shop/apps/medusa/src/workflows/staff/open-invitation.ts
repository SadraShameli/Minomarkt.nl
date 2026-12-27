import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';

import {
    isOfProvider,
    PASSWORD_PROVIDER,
} from '../account/password-identity.ts';

export async function isInvited(
    scope: MedusaContainer,
    email: string,
): Promise<boolean> {
    const [invite] = await scope.resolve(Modules.USER).listInvites(
        { accepted: false, email, expires_at: { $gt: new Date() } },
        { select: ['id'], take: 1 },
    );
    return invite !== undefined;
}

export async function findInvitedAddress(
    scope: MedusaContainer,
    token: string,
    authIdentityId: string,
): Promise<string | null> {
    const [invite, identity] = await Promise.all([
        scope.resolve(Modules.USER).validateInviteToken(token),
        scope
            .resolve(Modules.AUTH)
            .retrieveAuthIdentity(authIdentityId, {
                relations: ['provider_identities'],
            }),
    ]);
    const email = invite.email.toLowerCase();
    const isOwn =
        isOfProvider(identity, PASSWORD_PROVIDER) &&
        (identity.provider_identities ?? []).every(
            ({ entity_id }) => entity_id === email,
        );
    return isOwn ? email : null;
}
