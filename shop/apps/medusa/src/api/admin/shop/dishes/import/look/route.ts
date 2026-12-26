import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../../modules/staff/access/require-staff.ts';
import {
    ImportFile,
    type ImportLook,
    lookAtImport,
} from '../../../../../../workflows/catalogue/look-at-import.ts';
import { readInput } from '../../../../../read-input.ts';

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<ImportLook>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(await lookAtImport(scope, readInput(ImportFile, body)));
}
