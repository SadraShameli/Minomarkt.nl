import type {
    AuthIdentityDTO,
    MedusaContainer,
} from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';


const OfCustomer = z.object({ customer_id: z.string().min(1) });

export function customerIdOf(
    metadata: Record<string, unknown> | null | undefined,
): string | null {
    return OfCustomer.safeParse(metadata).data?.customer_id ?? null;
}

export const PASSWORD_PROVIDER = 'emailpass';

const SHORTEST_PASSWORD = 8;

export interface RightPassword {
    readonly authIdentityId: string;
    readonly customerId: string | null;
}

interface OwnPassword {
    readonly customerId: string;
    readonly email: string;
    readonly password: string;
}

interface KnownPassword {
    readonly identityId: string;
    readonly linkedId: string | null;
    readonly metadata: Record<string, unknown> | undefined;
    readonly rowId: string;
}

interface PasswordUndo {
    readonly known: KnownPassword | null;
    readonly madeId: string | null;
}

export function requireNewPassword(typed: string): string {
    const password = typed.trim();
    return password.length < SHORTEST_PASSWORD
        ? throwProblem(ProblemCode.PasswordTooShort, {
              minimum: SHORTEST_PASSWORD,
          })
        : password;
}

export async function findPassword(
    scope: MedusaContainer,
    email: string,
    typed: string,
): Promise<RightPassword | null> {
    const { authIdentity, success } = await scope
        .resolve(Modules.AUTH)
        .authenticate(PASSWORD_PROVIDER, {
            body: { email, password: typed.trim() },
        });
    return success && authIdentity
        ? {
              authIdentityId: authIdentity.id,
              customerId: customerIdOf(authIdentity.app_metadata),
          }
        : null;
}

export async function readIdentitiesOf(
    scope: MedusaContainer,
    customerId: string,
): Promise<AuthIdentityDTO[]> {
    return scope
        .resolve(Modules.AUTH)
        .listAuthIdentities(
            { app_metadata: { customer_id: customerId } },
            { relations: ['provider_identities'] },
        );
}

export function hasPerson({ app_metadata }: AuthIdentityDTO): boolean {
    return Object.values(app_metadata ?? {}).some(Boolean);
}

export async function dropLoosePasswords(
    scope: MedusaContainer,
    email: string,
): Promise<AuthIdentityDTO[]> {
    const auth = scope.resolve(Modules.AUTH);
    const loose = (
        await auth.listAuthIdentities(
            {
                provider_identities: {
                    entity_id: email,
                    provider: PASSWORD_PROVIDER,
                },
            },
            { relations: ['provider_identities'] },
        )
    ).filter((identity) => !hasPerson(identity));
    await auth.deleteAuthIdentities(loose.map(({ id }) => id));
    return loose;
}

export function isOfProvider(
    { provider_identities }: AuthIdentityDTO,
    provider: string,
): boolean {
    return (provider_identities ?? []).some(
        (identity) => identity.provider === provider,
    );
}

async function register(
    scope: MedusaContainer,
    { customerId, email, password }: OwnPassword,
): Promise<string | null> {
    const auth = scope.resolve(Modules.AUTH);
    const { authIdentity, success } = await auth.register(PASSWORD_PROVIDER, {
        body: { email, password },
    });
    if (!success || !authIdentity) {
        return null;
    }
    await auth.updateAuthIdentities({
        app_metadata: { customer_id: customerId },
        id: authIdentity.id,
    });
    return authIdentity.id;
}

export const savePassword = createStep(
    'save-password',
    async (own: OwnPassword, { container }) => {
        const { customerId, email, password } = own;
        const auth = container.resolve(Modules.AUTH);
        const [known] = await auth.listProviderIdentities({
            entity_id: email,
            provider: PASSWORD_PROVIDER,
        });
        if (!known?.auth_identity_id) {
            const madeId = await register(container, own);
            if (madeId === null) {
                throw new Error(
                    `The password of customer ${customerId} was not saved.`,
                );
            }
            const made: PasswordUndo = { known: null, madeId };
            return new StepResponse(undefined, made);
        }
        const identity = await auth.retrieveAuthIdentity(
            known.auth_identity_id,
        );
        const linkedId = customerIdOf(identity.app_metadata);
        if (linkedId !== null && linkedId !== customerId) {
            throw new Error(
                `The password address of customer ${customerId} is taken.`,
            );
        }
        const { success } = await auth.updateProvider(PASSWORD_PROVIDER, {
            entity_id: email,
            password,
        });
        if (!success) {
            throw new Error(
                `The password of customer ${customerId} was not changed.`,
            );
        }
        await auth.updateAuthIdentities({
            app_metadata: { customer_id: customerId },
            id: identity.id,
        });
        const changed: PasswordUndo = {
            known: {
                identityId: identity.id,
                linkedId,
                metadata: known.provider_metadata,
                rowId: known.id,
            },
            madeId: null,
        };
        return new StepResponse(undefined, changed);
    },
    async (undo, { container }) => {
        if (!undo) {
            return;
        }
        const auth = container.resolve(Modules.AUTH);
        if (undo.known) {
            const { identityId, linkedId, metadata, rowId } = undo.known;
            await auth.updateProviderIdentities([
                {
                    id: rowId,
                    provider_metadata: metadata,
                },
            ]);
            await auth.updateAuthIdentities({
                app_metadata: { customer_id: linkedId },
                id: identityId,
            });
        }
        if (undo.madeId !== null) {
            await auth.deleteAuthIdentities([undo.madeId]);
        }
    },
);
