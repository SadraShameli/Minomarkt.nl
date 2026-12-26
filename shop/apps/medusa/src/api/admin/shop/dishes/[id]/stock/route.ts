import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../../modules/staff/access/require-staff.ts';
import {
    DishStockBody,
    type SavedDishStock,
    startSettingDishStock,
} from '../../../../../../workflows/catalogue/set-dish-stock.ts';
import { readInput } from '../../../../../read-input.ts';

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SavedDishStock>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.DishStock);
    response.json(
        await startSettingDishStock(
            scope,
            person,
            readInput(Id, params.id),
            readInput(DishStockBody, body),
        ),
    );
}
