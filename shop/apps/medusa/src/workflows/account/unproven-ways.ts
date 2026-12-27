import type { AuthIdentityDTO } from '@medusajs/framework/types';
import {
    createStep,
    StepResponse,
    transform,
    when,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import { LinkKind } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { OLD_PASSWORD_PROVIDER } from '~/modules/old-password/service';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { endSessions } from './customer-token.ts';
import { cleanAddress, isConfirmed } from './email-address.ts';
import { findCustomerId } from './finish-sign-in.ts';
import {
    GOOGLE_PROVIDER,
    takeBack,
    takeIdentities,
} from './move-identities.ts';
import { makeOneTimeLink } from './one-time-links.ts';
import {
    dropLoosePasswordsStep,
    isOfProvider,
    PASSWORD_PROVIDER,
    readIdentitiesOf,
} from './password-identity.ts';

interface Dropped {
    readonly customerId: string | null;
    readonly hadPassword: boolean;
}

const NOTHING: Dropped = { customerId: null, hadPassword: false };

const FromOldShop = z.object({ from_old_shop: z.literal(true) });

function isPassword(identity: AuthIdentityDTO): boolean {
    return (
        isOfProvider(identity, PASSWORD_PROVIDER) ||
        isOfProvider(identity, OLD_PASSWORD_PROVIDER)
    );
}

function isUnproven(identity: AuthIdentityDTO, email: string): boolean {
    const isUnprovenGoogle = (identity.provider_identities ?? []).some(
        ({ provider, user_metadata }) => {
            const address = user_metadata?.email;
            const isProvenByGoogle =
                typeof address === 'string' && cleanAddress(address) === email;
            return (
                provider === GOOGLE_PROVIDER &&
                !isProvenByGoogle &&
                !FromOldShop.safeParse(user_metadata).success
            );
        },
    );
    return isPassword(identity) || isUnprovenGoogle;
}

export const dropWays = createStep(
    'drop-unproven-ways',
    async (email: string, { container }) => {
        const customerId = await findCustomerId(container, email);
        if (customerId === null) {
            return new StepResponse(NOTHING, null);
        }
        const [profile] = await container
            .resolve<PeopleService>(PEOPLE_MODULE)
            .listCustomerProfiles({ customer_id: customerId }, { take: 1 });
        const unproven = isConfirmed(email, profile?.confirmed_email)
            ? []
            : (await readIdentitiesOf(container, customerId)).filter(
                  (identity) => isUnproven(identity, email),
              );
        if (unproven.length === 0) {
            return new StepResponse(NOTHING, null);
        }
        const dropped: Dropped = {
            customerId,
            hadPassword: unproven.some(isPassword),
        };
        return new StepResponse(
            dropped,
            await takeIdentities(container, customerId, unproven),
        );
    },
    async (undo, { container }) => {
        if (undo) {
            await takeBack(container, undo);
        }
    },
);

export function dropUnprovenWays(
    email: WorkflowData<string>,
): WorkflowData<string | null> {
    dropLoosePasswordsStep(email);
    const dropped = dropWays(email);
    const customerId = transform(
        { dropped },
        (given) => given.dropped.customerId ?? '',
    );
    when(
        'an-unproven-way-was-dropped',
        { dropped },
        (given) => given.dropped.customerId !== null,
    ).then(() => {
        endSessions(customerId);
    });
    const link = when(
        'an-unproven-password-was-dropped',
        { dropped },
        (given) => given.dropped.hadPassword,
    ).then(() =>
        makeOneTimeLink({
            kind: LinkKind.SetPassword,
            subject: customerId,
            target: email,
        }),
    );
    return transform({ link }, (given) => given.link?.code ?? null);
}
