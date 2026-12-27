import type { MedusaContainer } from '@medusajs/framework/types';
import { RefusalKind } from '@minomarkt/shared/values/people';

import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';

export async function refusesReviews(
    scope: MedusaContainer,
    emailKey: string | null,
): Promise<boolean> {
    if (emailKey === null) {
        return false;
    }
    const refusals = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listMessageRefusals(
            { email_key: emailKey, kind: RefusalKind.Review },
            { select: ['id'], take: 1 },
        );
    return refusals.length > 0;
}
