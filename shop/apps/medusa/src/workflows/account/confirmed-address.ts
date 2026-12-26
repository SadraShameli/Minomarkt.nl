import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';

import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';

interface ProvenAddress {
    readonly customerId: string;
    readonly email: string;
}

export const noteConfirmedAddress = createStep(
    'note-confirmed-address',
    async ({ customerId, email }: ProvenAddress, { container }) => {
        const before = await container
            .resolve<PeopleService>(PEOPLE_MODULE)
            .changeProfile(customerId, { confirmed_email: email });
        return new StepResponse(undefined, {
            confirmedEmail: before.confirmed_email,
            customerId,
        });
    },
    async (undo, { container }) => {
        if (undo) {
            await container
                .resolve<PeopleService>(PEOPLE_MODULE)
                .changeProfile(undo.customerId, {
                    confirmed_email: undo.confirmedEmail,
                });
        }
    },
);
