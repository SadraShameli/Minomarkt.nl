import {
    createStep,
    StepResponse,
    transform,
    when,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import { LinkKind } from '@minomarkt/shared/values/people';

import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import { endSessions } from './customer-token.ts';
import { isConfirmed } from './email-address.ts';
import { findCustomerId } from './finish-sign-in.ts';
import { takeBack, takeIdentities } from './move-identities.ts';
import { makeOneTimeLink } from './one-time-links.ts';
import { isMadeInNewShop, readIdentitiesOf } from './password-identity.ts';

const dropPassword = createStep(
    'drop-unproven-password',
    async (email: string, { container }) => {
        const customerId = await findCustomerId(container, email);
        if (customerId === null) {
            return new StepResponse({ customerId: null }, null);
        }
        const [profile] = await container
            .resolve<PeopleService>(PEOPLE_MODULE)
            .listCustomerProfiles({ customer_id: customerId }, { take: 1 });
        const unproven = isConfirmed(email, profile?.confirmed_email)
            ? []
            : (await readIdentitiesOf(container, customerId)).filter(
                  isMadeInNewShop,
              );
        if (unproven.length === 0) {
            return new StepResponse({ customerId: null }, null);
        }
        return new StepResponse(
            { customerId },
            await takeIdentities(container, customerId, unproven),
        );
    },
    async (undo, { container }) => {
        if (undo) {
            await takeBack(container, undo);
        }
    },
);

export function dropUnprovenPassword(
    email: WorkflowData<string>,
): WorkflowData<string | null> {
    const dropped = dropPassword(email);
    const link = when(
        'an-unproven-password-was-dropped',
        { dropped },
        (given) => given.dropped.customerId !== null,
    ).then(() => {
        const customerId = transform(
            { dropped },
            (given) => given.dropped.customerId ?? '',
        );
        endSessions(customerId);
        return makeOneTimeLink({
            kind: LinkKind.SetPassword,
            subject: customerId,
            target: email,
        });
    });
    return transform({ link }, (given) => given.link?.code ?? null);
}
