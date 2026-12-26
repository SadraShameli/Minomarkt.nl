import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import {
    ImportDishesBody,
    type ImportedDishes,
    startImportingDishes,
} from '../../../../../workflows/catalogue/import-dishes.ts';
import { readInput } from '../../../../read-input.ts';

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<ImportedDishes>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(
        await startImportingDishes(
            scope,
            person,
            readInput(ImportDishesBody, body),
        ),
    );
}
