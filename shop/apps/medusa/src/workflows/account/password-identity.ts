import type {
    AuthIdentityDTO,
    MedusaContainer,
} from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import { OLD_PASSWORD_PROVIDER } from '../../modules/old-password/service.ts';
import { trimPassword } from '../../modules/old-password/wordpress-hash.ts';
import { customerIdOf } from './finish-sign-in.ts';

export const PASSWORD_PROVIDER = 'emailpass';

const FromOldShop = z.object({ from_old_shop: z.literal(true) });

const SHORTEST_PASSWORD = 8;

export interface RightPassword {
    readonly authIdentityId: string;
    readonly customerId: string | null;
    readonly isOld: boolean;
}

interface OwnPassword {
    readonly customerId: string;
    readonly email: string;
    readonly password: string;
}

interface MovingPassword {
    readonly email: string;
    readonly password: string;
    readonly right: RightPassword;
}

export function requireNewPassword(typed: string): string {
    const password = trimPassword(typed);
    return password.length < SHORTEST_PASSWORD
        ? throwProblem(ProblemCode.PasswordTooShort, {
              minimum: SHORTEST_PASSWORD,
          })
        : password;
}

function rightPassword(
    { app_metadata, id }: AuthIdentityDTO,
    isOld: boolean,
): RightPassword {
    return {
        authIdentityId: id,
        customerId: customerIdOf(app_metadata),
        isOld,
    };
}

export async function findPassword(
    scope: MedusaContainer,
    email: string,
    typed: string,
): Promise<RightPassword | null> {
    const auth = scope.resolve(Modules.AUTH);
    const body = { email, password: trimPassword(typed) };
    const own = await auth.authenticate(PASSWORD_PROVIDER, { body });
    const old = await auth.authenticate(OLD_PASSWORD_PROVIDER, { body });
    const ownIdentity = own.success ? own.authIdentity : undefined;
    const oldIdentity = old.success ? old.authIdentity : undefined;
    if (
        ownIdentity &&
        (customerIdOf(ownIdentity.app_metadata) !== null || !oldIdentity)
    ) {
        return rightPassword(ownIdentity, false);
    }
    return oldIdentity ? rightPassword(oldIdentity, true) : null;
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

export const dropLoosePasswordsStep = createStep(
    'drop-loose-passwords',
    async (email: string, { container }) =>
        new StepResponse(
            undefined,
            await dropLoosePasswords(container, email),
        ),
    async (loose, { container }) => {
        if (loose) {
            await container.resolve(Modules.AUTH).createAuthIdentities(loose);
        }
    },
);

export function isOfProvider(
    { provider_identities }: AuthIdentityDTO,
    provider: string,
): boolean {
    return (provider_identities ?? []).some(
        (identity) => identity.provider === provider,
    );
}

export function isFromOldShop(
    metadata: Record<string, unknown> | null | undefined,
): boolean {
    return FromOldShop.safeParse(metadata).success;
}

async function register(
    scope: MedusaContainer,
    { customerId, email, password }: OwnPassword,
    isMoved: boolean,
): Promise<string | null> {
    const auth = scope.resolve(Modules.AUTH);
    const { authIdentity, success } = await auth.register(PASSWORD_PROVIDER, {
        body: { email, password },
    });
    if (!success || !authIdentity) {
        return null;
    }
    const made = await auth.listProviderIdentities({
        auth_identity_id: authIdentity.id,
        provider: PASSWORD_PROVIDER,
    });
    await auth.updateProviderIdentities(
        made.map(({ id }) => ({
            id,
            user_metadata: { from_old_shop: isMoved },
        })),
    );
    await auth.updateAuthIdentities({
        app_metadata: { customer_id: customerId },
        id: authIdentity.id,
    });
    return authIdentity.id;
}

async function removeOldPasswords(
    scope: MedusaContainer,
    customerId: string,
): Promise<AuthIdentityDTO[]> {
    const old = (await readIdentitiesOf(scope, customerId)).filter((one) =>
        isOfProvider(one, OLD_PASSWORD_PROVIDER),
    );
    await scope
        .resolve(Modules.AUTH)
        .deleteAuthIdentities(old.map(({ id }) => id));
    return old;
}

export const moveOldPassword = createStep(
    'move-old-password',
    async ({ email, password, right }: MovingPassword, { container }) => {
        const { authIdentityId, customerId, isOld } = right;
        const madeId =
            isOld && customerId !== null
                ? await register(
                      container,
                      {
                          customerId,
                          email,
                          password: trimPassword(password),
                      },
                      true,
                  )
                : null;
        if (madeId === null || customerId === null) {
            return new StepResponse(authIdentityId, null);
        }
        const old = await removeOldPasswords(container, customerId);
        return new StepResponse(madeId, { madeId, old });
    },
    async (undo, { container }) => {
        if (undo) {
            const auth = container.resolve(Modules.AUTH);
            await auth.createAuthIdentities(undo.old);
            await auth.deleteAuthIdentities([undo.madeId]);
        }
    },
);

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
            const madeId = await register(container, own, false);
            if (madeId === null) {
                throw new Error(
                    `The password of customer ${customerId} was not saved.`,
                );
            }
            const old = await removeOldPasswords(container, customerId);
            return new StepResponse(undefined, { known: null, madeId, old });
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
        await auth.updateProviderIdentities([
            { id: known.id, user_metadata: { from_old_shop: false } },
        ]);
        await auth.updateAuthIdentities({
            app_metadata: { customer_id: customerId },
            id: identity.id,
        });
        const old = await removeOldPasswords(container, customerId);
        return new StepResponse(undefined, {
            known: {
                identityId: identity.id,
                linkedId,
                isMoved: isFromOldShop(known.user_metadata),
                metadata: known.provider_metadata,
                rowId: known.id,
            },
            madeId: null,
            old,
        });
    },
    async (undo, { container }) => {
        if (!undo) {
            return;
        }
        const auth = container.resolve(Modules.AUTH);
        await auth.createAuthIdentities(undo.old);
        if (undo.known) {
            const { identityId, isMoved, linkedId, metadata, rowId } =
                undo.known;
            await auth.updateProviderIdentities([
                {
                    id: rowId,
                    provider_metadata: metadata,
                    user_metadata: { from_old_shop: isMoved },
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
