import type {
    AuthenticationInput,
    AuthenticationResponse,
    AuthIdentityProviderService,
    IAuthProvider,
    Logger,
} from '@medusajs/framework/types';
import { AbstractAuthModuleProvider } from '@medusajs/framework/utils';
import googleProvider from '@medusajs/medusa/auth-google';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readEnvironment } from '../../environment.ts';
import { readKey, readSettings } from '../system/settings/read.ts';

const RETURN_PAGE = '/account/google/';

interface Dependencies {
    readonly logger: Logger;
}

interface Kept {
    readonly clientId: string;
    readonly clientSecret: string;
    readonly provider: IAuthProvider;
}

export class GoogleSignInService extends AbstractAuthModuleProvider {
    static identifier = 'google';
    static DISPLAY_NAME = 'Google';

    readonly #dependencies: Dependencies;
    #kept: Kept | null = null;

    constructor(dependencies: Dependencies, options: object) {
        super(dependencies, options);
        this.#dependencies = dependencies;
    }

    async authenticate(
        _: AuthenticationInput,
        identities: AuthIdentityProviderService,
    ): Promise<AuthenticationResponse> {
        return (await this.#withPresentKeys()).authenticate({}, identities);
    }

    async validateCallback(
        { query }: AuthenticationInput,
        identities: AuthIdentityProviderService,
    ): Promise<AuthenticationResponse> {
        return (await this.#withPresentKeys()).validateCallback(
            { query },
            identities,
        );
    }

    async #withPresentKeys(): Promise<IAuthProvider> {
        const [{ customerClientId: clientId }, secret] = await Promise.all([
            readSettings(SettingGroup.Google),
            readKey(SettingGroup.Google, 'customerClientSecret'),
        ]);
        const [GoogleProvider] = googleProvider.services ?? [];
        if (clientId === '' || !secret.ok || !GoogleProvider) {
            throw new Error('Signing in with Google has no keys.');
        }
        const clientSecret = secret.value;
        if (
            this.#kept?.clientId !== clientId ||
            this.#kept.clientSecret !== clientSecret
        ) {
            const callbackUrl = new URL(
                RETURN_PAGE,
                readEnvironment().SITE_ADDRESS,
            ).href;
            this.#kept = {
                clientId,
                clientSecret,
                provider: new GoogleProvider(this.#dependencies, {
                    callbackUrl,
                    clientId,
                    clientSecret,
                }),
            };
        }
        return this.#kept.provider;
    }
}
