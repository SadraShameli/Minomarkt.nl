import type { AuthIdentityDTO } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    StepResponse,
    transform,
    when,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import { LinkKind } from '@minomarkt/shared/values/people';

import { OLD_PASSWORD_PROVIDER } from '~/modules/old-password/service';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';

import { cleanAddress, isConfirmed } from './email-address.ts';
import {
    GOOGLE_PROVIDER,
    type IdentityUndo,
    takeBack,
    takeIdentities,
} from './move-identities.ts';
import { makeOneTimeLink } from './one-time-links.ts';
import {
    dropLoosePasswords,
    isOfProvider,
    PASSWORD_PROVIDER,
    readIdentitiesOf,
} from './password-identity.ts';

interface ProvenAddress {
    readonly customerId: string;
    readonly email: string;
    readonly previousEmail: string | null;
}

interface Confirmed {
    readonly isPasswordGone: boolean;
}

interface ConfirmUndo {
    readonly profile: {
        readonly confirmedEmail: string | null;
        readonly validAfter: string | null;
    } | null;
    readonly ways: IdentityUndo;
}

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
            return provider === GOOGLE_PROVIDER && !isProvenByGoogle;
        },
    );
    return isPassword(identity) || isUnprovenGoogle;
}

export const confirmAddress = createStep(
    'confirm-address',
    async (
        { customerId, email, previousEmail }: ProvenAddress,
        { container },
    ) => {
        const people = container.resolve<PeopleService>(PEOPLE_MODULE);
        const customer = await container
            .resolve(Modules.CUSTOMER)
            .retrieveCustomer(customerId, { select: ['id', 'email'] });
        const [profile] = await people.listCustomerProfiles(
            { customer_id: customerId },
            { take: 1 },
        );
        const isOwn = cleanAddress(customer.email) === email;
        const isKnown = [email, previousEmail].some((address) =>
            isConfirmed(address, profile?.confirmed_email),
        );
        const unproven =
            isOwn && !isKnown
                ? (await readIdentitiesOf(container, customerId)).filter(
                      (identity) => isUnproven(identity, email),
                  )
                : [];
        const loose = await dropLoosePasswords(container, email);
        const taken = await takeIdentities(container, customerId, unproven);
        const ways: IdentityUndo = {
            ...taken,
            deleted: [...taken.deleted, ...loose],
        };
        try {
            const before = isOwn
                ? await people.changeProfile(customerId, {
                      confirmed_email: email,
                      ...(unproven.length > 0 && {
                          sessions_valid_after: new Date(),
                      }),
                  })
                : null;
            return new StepResponse<Confirmed, ConfirmUndo>(
                { isPasswordGone: unproven.some(isPassword) },
                {
                    profile: before && {
                        confirmedEmail: before.confirmed_email,
                        validAfter:
                            before.sessions_valid_after?.toISOString() ?? null,
                    },
                    ways,
                },
            );
        } catch (error) {
            await takeBack(container, ways);
            throw error;
        }
    },
    async (undo, { container }) => {
        if (!undo) {
            return;
        }
        const { profile, ways } = undo;
        await takeBack(container, ways);
        if (profile) {
            await container
                .resolve<PeopleService>(PEOPLE_MODULE)
                .changeProfile(ways.customerId, {
                    confirmed_email: profile.confirmedEmail,
                    sessions_valid_after:
                        profile.validAfter === null
                            ? null
                            : new Date(profile.validAfter),
                });
        }
    },
);

export function codeForNewPassword(
    { customerId, email }: Pick<ProvenAddress, 'customerId' | 'email'>,
    confirmed: WorkflowData<Confirmed> | undefined,
): WorkflowData<string | null> {
    const link = when(
        'an-unproven-password-was-removed',
        { confirmed },
        (given) => given.confirmed?.isPasswordGone === true,
    ).then(() =>
        makeOneTimeLink({
            kind: LinkKind.SetPassword,
            subject: customerId,
            target: email,
        }),
    );
    return transform({ link }, (given) => given.link?.code ?? null);
}
