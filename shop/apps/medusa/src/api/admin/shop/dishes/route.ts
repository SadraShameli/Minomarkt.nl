import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { readInput } from '~/api/read-input';
import { ACTION_KEY_HEADER, makeOnce } from '~/lib/make-once';
import { requireStaff } from '~/modules/staff/access/require-staff';
import {
    type ListedDish,
    readDishList,
} from '~/workflows/catalogue/read/read-dishes';
import {
    type SavedDish,
    startMakingDish,
} from '~/workflows/catalogue/save-dish';
import { NewDish } from '~/workflows/catalogue/schemas';

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ dishes: ListedDish[] }>,
): Promise<void> {
    await requireStaff(scope, auth);
    response.json({ dishes: await readDishList(scope) });
}

export async function POST(
    { auth_context: auth, body, headers, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SavedDish>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(
        await makeOnce(scope, headers[ACTION_KEY_HEADER], () =>
            startMakingDish(scope, person, readInput(NewDish, body)),
        ),
    );
}
