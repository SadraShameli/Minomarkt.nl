import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { readInput } from '~/api/read-input';
import { requireStaff } from '~/modules/staff/access/require-staff';
import {
    JoinTermsBody,
    startJoiningTerms,
} from '~/workflows/catalogue/join-terms';

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ termId: string }>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    const termId = readInput(Id, params.id);
    const { other: goneId } = readInput(JoinTermsBody, body);
    await startJoiningTerms(scope, person, { goneId, termId });
    response.json({ termId });
}
