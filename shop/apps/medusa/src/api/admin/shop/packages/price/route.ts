import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import {
    type CalculatedPackage,
    calculatePackage,
    PackagePriceQuestion,
} from '../../../../../workflows/catalogue/read/read-packages.ts';
import { readInput } from '../../../../read-input.ts';

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<CalculatedPackage>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(
        await calculatePackage(scope, readInput(PackagePriceQuestion, body)),
    );
}
