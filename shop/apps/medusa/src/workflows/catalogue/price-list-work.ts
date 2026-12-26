import type { AuthenticatedMedusaRequest } from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../modules/staff/access/require-staff.ts';
import { withOfferSentence } from './offer-rules.ts';
import { asStaff, type CatalogueAct } from './staff-work.ts';

export async function asOfferWork<Result>(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest<unknown>,
    subject: string | null,
    run: (act: CatalogueAct) => Promise<Result>,
): Promise<Result> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    return withOfferSentence(() =>
        asStaff(
            scope,
            person,
            { action: StaffAction.CatalogueEdit, subject },
            run,
        ),
    );
}
