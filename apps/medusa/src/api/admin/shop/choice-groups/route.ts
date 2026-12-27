import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { readInput } from '~/api/read-input';
import { ACTION_KEY_HEADER, makeOnce } from '~/lib/make-once';
import { requireStaff } from '~/modules/staff/access/require-staff';
import {
    type ListedGroup,
    readChoiceGroupList,
} from '~/workflows/catalogue/read/read-choice-groups';
import {
    type SavedChoiceGroup,
    startSavingGroup,
} from '~/workflows/catalogue/save-choice-group';
import { ChoiceGroupInput } from '~/workflows/catalogue/schemas';

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ groups: ListedGroup[] }>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json({ groups: await readChoiceGroupList(scope) });
}

export async function POST(
    { auth_context: auth, body, headers, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SavedChoiceGroup>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(
        await makeOnce(scope, headers[ACTION_KEY_HEADER], () =>
            startSavingGroup(scope, person, {
                groupId: null,
                state: null,
                wanted: readInput(ChoiceGroupInput, body),
            }),
        ),
    );
}
