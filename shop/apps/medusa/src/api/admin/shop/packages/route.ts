import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import {
    type ListedPackage,
    readPackageList,
} from '../../../../workflows/catalogue/read/read-packages.ts';
import {
    NewPackage,
    type SavedPackage,
    startMakingPackage,
} from '../../../../workflows/catalogue/save-package.ts';
import { readInput } from '../../../read-input.ts';

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ packages: ListedPackage[] }>,
): Promise<void> {
    await requireStaff(scope, auth);
    response.json({ packages: await readPackageList(scope) });
}

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SavedPackage>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(
        await startMakingPackage(scope, person, readInput(NewPackage, body)),
    );
}
