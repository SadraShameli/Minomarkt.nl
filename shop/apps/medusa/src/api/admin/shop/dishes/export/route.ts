import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { dayOf } from '@minomarkt/shared/dates';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import { exportDishes } from '../../../../../workflows/catalogue/export-dishes.ts';

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response
        .set({
            'cache-control': 'no-store',
            'content-disposition': `attachment; filename="gerechten-${dayOf(new Date())}.csv"`,
            'content-type': 'text/csv; charset=utf-8',
        })
        .send(await exportDishes(scope));
}
