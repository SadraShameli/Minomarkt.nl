import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import {
    type DishForStaff,
    readDishForStaff,
} from '../../../../../workflows/catalogue/read/read-dishes.ts';
import {
    SaveDishBody,
    type SavedDish,
    startSavingDish,
} from '../../../../../workflows/catalogue/save-dish.ts';
import { confirmedOr } from '../../../../../workflows/catalogue/schemas.ts';
import { readInput } from '../../../../read-input.ts';

export async function GET(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<DishForStaff>,
): Promise<void> {
    await requireStaff(scope, auth);
    response.json(await readDishForStaff(scope, readInput(Id, params.id)));
}

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SavedDish>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(
        await startSavingDish(
            scope,
            person,
            readInput(Id, params.id),
            readInput(confirmedOr(SaveDishBody, body), body),
        ),
    );
}
