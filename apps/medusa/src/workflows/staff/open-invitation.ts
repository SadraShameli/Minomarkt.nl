import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';

import {
    isOfProvider,
    PASSWORD_PROVIDER,
} from '~/workflows/account/password-identity';

import { readInvitationOf } from './invite-link';

export async function isInvited(
    scope: MedusaContainer,
    email: string,
): Promise<boolean> {
    const invites = await scope
        .resolve(Modules.USER)
        .listInvites({ email }, { select: ['id', 'accepted', 'expires_at'] });
    const now = new Date();
    return invites.some(
        ({ accepted, expires_at }) => !accepted && new Date(expires_at) > now,
    );
}

interface OwnInvitation {
    readonly email: string;
    readonly token: string;
}

export async function findOwnInvitation(
    scope: MedusaContainer,
    shown: string,
    authIdentityId: string,
): Promise<OwnInvitation | null> {
    const [invite, identity] = await Promise.all([
        readInvitationOf(scope, shown),
        scope.resolve(Modules.AUTH).retrieveAuthIdentity(authIdentityId, {
            relations: ['provider_identities'],
        }),
    ]);
    const email = invite.email.toLowerCase();
    const isOwn =
        isOfProvider(identity, PASSWORD_PROVIDER) &&
        (identity.provider_identities ?? []).every(
            ({ entity_id }) => entity_id === email,
        );
    return isOwn ? { email, token: invite.token } : null;
}
