import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';

import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import {
    type FoundBalances,
    PointsListQuestion,
    readPointsList,
} from '../../../../workflows/customers/read/points-list.ts';
import { readBody } from '../../../../workflows/settings/input.ts';

export async function GET(
    { auth_context: auth, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<FoundBalances>,
): Promise<void> {
    await requireStaff(scope, auth);
    response.json(
        await readPointsList(scope, readBody(PointsListQuestion, query)),
    );
}
