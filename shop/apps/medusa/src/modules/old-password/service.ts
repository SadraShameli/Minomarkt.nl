import type {
    AuthenticationInput,
    AuthenticationResponse,
    AuthIdentityDTO,
    AuthIdentityProviderService,
} from '@medusajs/framework/types';
import {
    AbstractAuthModuleProvider,
    MedusaError,
} from '@medusajs/framework/utils';
import * as z from 'zod';

import { isWordpressPassword } from './wordpress-hash.ts';

export const OLD_PASSWORD_PROVIDER = 'old-password';

const REFUSED: AuthenticationResponse = {
    error: 'Invalid email or password',
    success: false,
};

const Attempt = z.object({
    email: z.string().trim().toLowerCase().min(1),
    password: z.string().min(1),
});

async function find(
    email: string,
    identities: AuthIdentityProviderService,
): Promise<AuthIdentityDTO | null> {
    try {
        return await identities.retrieve({ entity_id: email });
    } catch (error) {
        if (
            MedusaError.isMedusaError(error) &&
            error.type === MedusaError.Types.NOT_FOUND
        ) {
            return null;
        }
        throw error;
    }
}

function withoutHash(identity: AuthIdentityDTO): AuthIdentityDTO {
    return {
        ...identity,
        provider_identities: identity.provider_identities?.map((own) => {
            if (own.provider !== OLD_PASSWORD_PROVIDER) {
                return own;
            }
            const { password: _, ...rest } = own.provider_metadata ?? {};
            return { ...own, provider_metadata: rest };
        }),
    };
}

export class OldPasswordService extends AbstractAuthModuleProvider {
    static override identifier = OLD_PASSWORD_PROVIDER;
    static override DISPLAY_NAME = 'Wachtwoord van de oude winkel';

    async authenticate(
        { body }: AuthenticationInput,
        identities: AuthIdentityProviderService,
    ): Promise<AuthenticationResponse> {
        const attempt = Attempt.safeParse(body);
        if (!attempt.success) {
            return REFUSED;
        }
        const { email, password } = attempt.data;
        const identity = await find(email, identities);
        const stored = identity?.provider_identities?.find(
            ({ provider }) => provider === OLD_PASSWORD_PROVIDER,
        )?.provider_metadata?.password;
        const isRight = await isWordpressPassword(password, stored);
        return identity && isRight
            ? { authIdentity: withoutHash(identity), success: true }
            : REFUSED;
    }
}
