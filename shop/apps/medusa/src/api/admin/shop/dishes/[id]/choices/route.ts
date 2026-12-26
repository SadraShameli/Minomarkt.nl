import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../../modules/staff/access/require-staff.ts';
import {
    SaveDishChoicesBody,
    type SavedDishChoices,
    startSavingDishChoices,
} from '../../../../../../workflows/catalogue/save-dish-choices.ts';
import { readInput } from '../../../../../read-input.ts';

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SavedDishChoices>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.DishChoice);
    response.json(
        await startSavingDishChoices(
            scope,
            person,
            readInput(Id, params.id),
            readInput(SaveDishChoicesBody, body),
        ),
    );
}
