import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';

const PASSWORD_PROVIDER = 'emailpass';

export const Account = {
    Customer: 'customer_id',
    Staff: 'user_id',
} as const;

export type Account = (typeof Account)[keyof typeof Account];

export interface SignIn {
    readonly account: Account;
    readonly email: string;
    readonly id: string;
    readonly password: string;
}

export function readPassword(name: string): string {
    const password = process.env[name];
    if (!password) {
        throw new Error(`${name} is missing. "bun run local" makes it.`);
    }
    return password;
}

export async function ensureSignIn(
    container: MedusaContainer,
    { account, email, id, password }: SignIn,
): Promise<void> {
    const auth = container.resolve(Modules.AUTH);
    const [known] = await auth.listAuthIdentities({
        provider_identities: { entity_id: email, provider: PASSWORD_PROVIDER },
    });
    if (known?.app_metadata?.[account] === id) {
        return;
    }
    if (known?.app_metadata && Object.keys(known.app_metadata).length > 0) {
        await auth.updateAuthIdentities({
            app_metadata: { ...known.app_metadata, [account]: id },
            id: known.id,
        });
        return;
    }
    const { authIdentity, error } = await auth.register(PASSWORD_PROVIDER, {
        body: { email, password },
    });
    if (!authIdentity) {
        throw new Error(`No sign-in for ${email}: ${error ?? 'no reason'}`);
    }
    await auth.updateAuthIdentities({
        app_metadata: { [account]: id },
        id: authIdentity.id,
    });
}
