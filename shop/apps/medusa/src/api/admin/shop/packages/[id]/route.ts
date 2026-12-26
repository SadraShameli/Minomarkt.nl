import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import {
    type PackageForStaff,
    readPackageForStaff,
} from '../../../../../workflows/catalogue/read/read-packages.ts';
import {
    type SavedPackage,
    SavePackageBody,
    startSavingPackage,
} from '../../../../../workflows/catalogue/save-package.ts';
import { readInput } from '../../../../read-input.ts';

export async function GET(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<PackageForStaff>,
): Promise<void> {
    await requireStaff(scope, auth);
    response.json(await readPackageForStaff(scope, readInput(Id, params.id)));
}

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SavedPackage>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(
        await startSavingPackage(
            scope,
            person,
            readInput(Id, params.id),
            readInput(SavePackageBody, body),
        ),
    );
}
