import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { readInput } from '~/api/read-input';
import { ACTION_KEY_HEADER, makeOnce } from '~/lib/make-once';
import { requireStaff } from '~/modules/staff/access/require-staff';
import {
    type CopiedDish,
    startCopyingDish,
} from '~/workflows/catalogue/copy-dish';

export async function POST(
    { auth_context: auth, headers, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<CopiedDish>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(
        await makeOnce(scope, headers[ACTION_KEY_HEADER], () =>
            startCopyingDish(scope, person, readInput(Id, params.id)),
        ),
    );
}
