import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import {
    type ChoiceGroupForOwner,
    readChoiceGroup,
} from '../../../../../workflows/catalogue/read/read-choice-groups.ts';
import { startRemovingGroup } from '../../../../../workflows/catalogue/remove-choice-group.ts';
import {
    SaveChoiceGroupBody,
    type SavedChoiceGroup,
    startSavingGroup,
} from '../../../../../workflows/catalogue/save-choice-group.ts';
import { readInput } from '../../../../read-input.ts';

export async function GET(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<ChoiceGroupForOwner>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(await readChoiceGroup(scope, readInput(Id, params.id)));
}

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SavedChoiceGroup>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    const { group, state } = readInput(SaveChoiceGroupBody, body);
    response.json(
        await startSavingGroup(scope, person, {
            groupId: readInput(Id, params.id),
            state,
            wanted: group,
        }),
    );
}

export async function DELETE(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ isRemoved: true }>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    await startRemovingGroup(scope, person, readInput(Id, params.id));
    response.json({ isRemoved: true });
}
