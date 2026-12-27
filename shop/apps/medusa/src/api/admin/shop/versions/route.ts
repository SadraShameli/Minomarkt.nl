import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { requireStaff } from '~/modules/staff/access/require-staff';
import {
    type CatalogueVersionForOwner,
    readVersions,
} from '~/workflows/catalogue/read-version';
import { readInput } from '~/api/read-input';

const VersionsQuestion = z.object({ product: Id });

export async function GET(
    { auth_context: auth, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ versions: CatalogueVersionForOwner[] }>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    const { product } = readInput(VersionsQuestion, query);
    response.json({ versions: await readVersions(scope, product) });
}
