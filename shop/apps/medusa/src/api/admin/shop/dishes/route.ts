import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import {
    type ListedDish,
    readDishList,
} from '../../../../workflows/catalogue/read/read-dishes.ts';
import {
    type SavedDish,
    startMakingDish,
} from '../../../../workflows/catalogue/save-dish.ts';
import { NewDish } from '../../../../workflows/catalogue/schemas.ts';
import { readInput } from '../../../read-input.ts';

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ dishes: ListedDish[] }>,
): Promise<void> {
    await requireStaff(scope, auth);
    response.json({ dishes: await readDishList(scope) });
}

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SavedDish>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(
        await startMakingDish(scope, person, readInput(NewDish, body)),
    );
}
