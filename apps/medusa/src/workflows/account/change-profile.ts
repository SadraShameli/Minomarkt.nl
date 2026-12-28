import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { Locale } from '@minomarkt/shared/values/locale';
import { z } from 'zod';

import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';

const text = z.string().nullable();
const moment = z.coerce.date().nullable();

const ProfileChange = z
    .object({
        confirmed_email: text,
        display_name: text,
        language: z.enum(Locale),
        last_sign_in_at: moment,
        preferred_pickup_time: text,
        sessions_valid_after: moment,
    })
    .partial();

interface ChangeProfileInput {
    readonly change: z.input<typeof ProfileChange>;
    readonly customerId: string;
}

export const changeProfile = createStep(
    'change-profile',
    async ({ change, customerId }: ChangeProfileInput, { container }) => {
        const before = await container
            .resolve<PeopleService>(PEOPLE_MODULE)
            .changeProfile(customerId, ProfileChange.parse(change));
        const kept = Object.fromEntries(
            Object.entries(before).filter(([field]) =>
                Object.hasOwn(change, field),
            ),
        );
        return new StepResponse(undefined, {
            change: ProfileChange.parse(kept),
            customerId,
        });
    },
    async (undo, { container }) => {
        if (undo) {
            await container
                .resolve<PeopleService>(PEOPLE_MODULE)
                .changeProfile(
                    undo.customerId,
                    ProfileChange.parse(undo.change),
                );
        }
    },
);
