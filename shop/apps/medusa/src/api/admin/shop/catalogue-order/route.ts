import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import {
    SaveOrderBody,
    startSavingOrder,
} from '../../../../workflows/catalogue/save-order.ts';
import { readInput } from '../../../read-input.ts';

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ movedIds: readonly string[] }>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json({
        movedIds: await startSavingOrder(
            scope,
            person,
            readInput(SaveOrderBody, body),
        ),
    });
}
