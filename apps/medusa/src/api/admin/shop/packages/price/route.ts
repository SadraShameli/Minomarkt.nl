import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { readInput } from '~/api/read-input';
import { requireStaff } from '~/modules/staff/access/require-staff';
import {
    type CalculatedPackage,
    calculatePackage,
    PackagePriceQuestion,
} from '~/workflows/catalogue/read/read-packages';

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<CalculatedPackage>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(
        await calculatePackage(scope, readInput(PackagePriceQuestion, body)),
    );
}
