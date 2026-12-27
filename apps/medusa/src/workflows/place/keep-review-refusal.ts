import type { MedusaContainer } from '@medusajs/framework/types';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { RefusalKind } from '@minomarkt/shared/values/people';

import { SmallLock, underSmallLock } from '~/lib/locks';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { refusesReviews } from '~/workflows/review-requests/refuses-reviews';

import { readOrderRecord } from './change-state';

async function saveRefusal(
    scope: MedusaContainer,
    emailKey: string,
): Promise<string | null> {
    if (await refusesReviews(scope, emailKey)) {
        return null;
    }
    const { id } = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .createMessageRefusals({
            email_key: emailKey,
            kind: RefusalKind.Review,
            time: new Date(),
        });
    return id;
}

export const keepReviewRefusal = createStep(
    'keep-review-refusal',
    async ({ orderId }: { orderId: string }, { container }) => {
        const record = await readOrderRecord(container, orderId);
        const { email_key: emailKey, review_objection: isRefused } = record;
        const refusalId =
            isRefused && emailKey !== null
                ? await underSmallLock(
                      container,
                      SmallLock.address(emailKey),
                      () => saveRefusal(container, emailKey),
                  )
                : null;
        return new StepResponse(undefined, refusalId);
    },
    async (refusalId, { container }) => {
        if (refusalId) {
            await container
                .resolve<PeopleService>(PEOPLE_MODULE)
                .deleteMessageRefusals(refusalId);
        }
    },
);
