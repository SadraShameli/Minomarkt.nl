import type {
    AuthIdentityDTO,
    MedusaContainer,
} from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';

import { throwProblem } from '../../lib/problem.ts';
import { OLD_PASSWORD_PROVIDER } from '../../modules/old-password/service.ts';
import { SIGN_IN_LINK_PROVIDER } from '../../modules/sign-in-link/service.ts';
import {
    isOfProvider,
    PASSWORD_PROVIDER,
    readIdentitiesOf,
} from './password-identity.ts';

export const GOOGLE_PROVIDER = 'google';

const NAMED_BY_ADDRESS: readonly string[] = [
    PASSWORD_PROVIDER,
    OLD_PASSWORD_PROVIDER,
    SIGN_IN_LINK_PROVIDER,
];
const NOT_BY_LINK: readonly string[] = [
    PASSWORD_PROVIDER,
    OLD_PASSWORD_PROVIDER,
    GOOGLE_PROVIDER,
];

interface AddressMove {
    readonly customerId: string;
    readonly from: string;
    readonly to: string;
}

export interface IdentityUndo {
    readonly customerId: string;
    readonly deleted: AuthIdentityDTO[];
    readonly detachedIds: string[];
    readonly renamed: { readonly entity_id: string; readonly id: string }[];
}

function hasPerson({ app_metadata }: AuthIdentityDTO): boolean {
    return Object.values(app_metadata ?? {}).some(Boolean);
}

function isOfStaff({ app_metadata }: AuthIdentityDTO): boolean {
    return Boolean(app_metadata?.user_id);
}

async function detach(
    scope: MedusaContainer,
    identities: readonly AuthIdentityDTO[],
): Promise<string[]> {
    const auth = scope.resolve(Modules.AUTH);
    for (const { id } of identities) {
        await auth.updateAuthIdentities({
            app_metadata: { customer_id: null },
            id,
        });
    }
    return identities.map(({ id }) => id);
}

export async function takeBack(
    scope: MedusaContainer,
    { customerId, deleted, detachedIds, renamed }: IdentityUndo,
): Promise<void> {
    const auth = scope.resolve(Modules.AUTH);
    await auth.updateProviderIdentities(renamed);
    await auth.createAuthIdentities(deleted);
    for (const id of detachedIds) {
        await auth.updateAuthIdentities({
            app_metadata: { customer_id: customerId },
            id,
        });
    }
}

async function freeAddress(
    scope: MedusaContainer,
    provider: string,
    email: string,
): Promise<AuthIdentityDTO[]> {
    const auth = scope.resolve(Modules.AUTH);
    const taken = await auth.listAuthIdentities(
        { provider_identities: { entity_id: email, provider } },
        { relations: ['provider_identities'] },
    );
    if (taken.some(hasPerson)) {
        throwProblem(ProblemCode.AddressInUse, {});
    }
    await auth.deleteAuthIdentities(taken.map(({ id }) => id));
    return taken;
}

export const moveIdentities = createStep(
    'move-identities-to-address',
    async ({ customerId, from, to }: AddressMove, { container }) => {
        const auth = container.resolve(Modules.AUTH);
        const identities = await readIdentitiesOf(container, customerId);
        const named = identities.flatMap((identity) =>
            (identity.provider_identities ?? [])
                .filter(
                    ({ entity_id, provider }) =>
                        entity_id === from &&
                        NAMED_BY_ADDRESS.includes(provider),
                )
                .map(({ id, provider }) => ({ id, identity, provider })),
        );
        const undo: IdentityUndo = {
            customerId,
            deleted: [],
            detachedIds: [],
            renamed: [],
        };
        try {
            for (const { id, identity, provider } of named) {
                if (isOfStaff(identity)) {
                    undo.detachedIds.push(
                        ...(await detach(container, [identity])),
                    );
                    continue;
                }
                undo.deleted.push(
                    ...(await freeAddress(container, provider, to)),
                );
                await auth.updateProviderIdentities([{ entity_id: to, id }]);
                undo.renamed.push({ entity_id: from, id });
            }
        } catch (error) {
            await takeBack(container, undo);
            throw error;
        }
        return new StepResponse(undefined, undo);
    },
    async (undo, { container }) => {
        if (undo) {
            await takeBack(container, undo);
        }
    },
);

export async function takeIdentities(
    scope: MedusaContainer,
    customerId: string,
    identities: readonly AuthIdentityDTO[],
): Promise<IdentityUndo> {
    const deleted = identities.filter((identity) => !isOfStaff(identity));
    await scope
        .resolve(Modules.AUTH)
        .deleteAuthIdentities(deleted.map(({ id }) => id));
    return {
        customerId,
        deleted,
        detachedIds: await detach(scope, identities.filter(isOfStaff)),
        renamed: [],
    };
}

export const keepOnlyLinks = createStep(
    'keep-only-sign-in-by-link',
    async (customerId: string, { container }) => {
        const others = (await readIdentitiesOf(container, customerId)).filter(
            (identity) =>
                NOT_BY_LINK.some((provider) =>
                    isOfProvider(identity, provider),
                ),
        );
        return new StepResponse(
            undefined,
            await takeIdentities(container, customerId, others),
        );
    },
    async (undo, { container }) => {
        if (undo) {
            await takeBack(container, undo);
        }
    },
);
