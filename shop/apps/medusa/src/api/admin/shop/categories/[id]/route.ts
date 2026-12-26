import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import {
    type CategoryForOwner,
    readCategory,
} from '../../../../../workflows/catalogue/read/read-category.ts';
import {
    SaveCategoryBody,
    type SavedCategory,
    startSavingCategory,
} from '../../../../../workflows/catalogue/save-category.ts';
import { readInput } from '../../../../read-input.ts';

export async function GET(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<CategoryForOwner>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(await readCategory(scope, readInput(Id, params.id)));
}

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SavedCategory>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(
        await startSavingCategory(
            scope,
            person,
            readInput(Id, params.id),
            readInput(SaveCategoryBody, body),
        ),
    );
}
