import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import {
    type ListedGroup,
    readChoiceGroupList,
} from '../../../../workflows/catalogue/read/read-choice-groups.ts';
import {
    type SavedChoiceGroup,
    startSavingGroup,
} from '../../../../workflows/catalogue/save-choice-group.ts';
import { ChoiceGroupInput } from '../../../../workflows/catalogue/schemas.ts';
import { readInput } from '../../../read-input.ts';

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ groups: ListedGroup[] }>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json({ groups: await readChoiceGroupList(scope) });
}

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SavedChoiceGroup>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(
        await startSavingGroup(scope, person, {
            groupId: null,
            state: null,
            wanted: readInput(ChoiceGroupInput, body),
        }),
    );
}
