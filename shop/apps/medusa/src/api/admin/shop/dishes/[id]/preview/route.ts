import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../../modules/staff/access/require-staff.ts';
import {
    type PreviewAddress,
    readPreviewAddress,
} from '../../../../../../workflows/catalogue/read/read-preview-address.ts';
import { readInput } from '../../../../../read-input.ts';

export async function POST(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<PreviewAddress>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(await readPreviewAddress(scope, readInput(Id, params.id)));
}
