import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { readInput } from '~/api/read-input';
import { ACTION_KEY_HEADER, makeOnce } from '~/lib/make-once';
import { requireStaff } from '~/modules/staff/access/require-staff';
import {
    type ListedPackage,
    readPackageList,
} from '~/workflows/catalogue/read/read-packages';
import {
    NewPackage,
    type SavedPackage,
    startMakingPackage,
} from '~/workflows/catalogue/save-package';

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ packages: ListedPackage[] }>,
): Promise<void> {
    await requireStaff(scope, auth);
    response.json({ packages: await readPackageList(scope) });
}

export async function POST(
    { auth_context: auth, body, headers, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SavedPackage>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(
        await makeOnce(scope, headers[ACTION_KEY_HEADER], () =>
            startMakingPackage(scope, person, readInput(NewPackage, body)),
        ),
    );
}
