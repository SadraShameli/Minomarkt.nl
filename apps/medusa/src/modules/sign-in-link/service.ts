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
import { LONGEST_EMAIL } from '@minomarkt/shared/shapes/basics';
import * as z from 'zod';

export const SIGN_IN_LINK_PROVIDER = 'sign-in-link';

const REFUSED: AuthenticationResponse = {
    error: 'Authentication failed',
    success: false,
};

const OwnCall = z.strictObject({
    body: z.strictObject({
        email: z
            .string()
            .trim()
            .toLowerCase()
            .max(LONGEST_EMAIL)
            .pipe(z.email()),
    }),
});

async function findOrMake(
    email: string,
    identities: AuthIdentityProviderService,
): Promise<AuthIdentityDTO> {
    try {
        return await identities.retrieve({ entity_id: email });
    } catch (error) {
        if (
            MedusaError.isMedusaError(error) &&
            error.type === MedusaError.Types.NOT_FOUND
        ) {
            return identities.create({ entity_id: email });
        }
        throw error;
    }
}

export class SignInLinkService extends AbstractAuthModuleProvider {
    static override identifier = SIGN_IN_LINK_PROVIDER;
    static override DISPLAY_NAME = 'Link per e-mail';

    async authenticate(): Promise<AuthenticationResponse> {
        return REFUSED;
    }

    override async register(
        data: AuthenticationInput,
        identities: AuthIdentityProviderService,
    ): Promise<AuthenticationResponse> {
        const call = OwnCall.safeParse(data);
        return call.success
            ? {
                  authIdentity: await findOrMake(
                      call.data.body.email,
                      identities,
                  ),
                  success: true,
              }
            : REFUSED;
    }
}
