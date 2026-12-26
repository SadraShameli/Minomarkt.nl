import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../../modules/staff/access/require-staff.ts';
import {
    type RestoredVersion,
    RestoreVersionBody,
    startRestoring,
} from '../../../../../../workflows/catalogue/restore-version.ts';
import { confirmedOr } from '../../../../../../workflows/catalogue/schemas.ts';
import { readInput } from '../../../../../read-input.ts';

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<RestoredVersion>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(
        await startRestoring(
            scope,
            person,
            readInput(Id, params.id),
            readInput(confirmedOr(RestoreVersionBody, body), body),
        ),
    );
}
