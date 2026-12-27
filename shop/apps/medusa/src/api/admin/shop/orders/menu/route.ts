import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '~/modules/staff/access/require-staff';
import { readCatalogue } from '~/workflows/menu/read-catalogue';
import type { OrderMenu } from '~/workflows/staff-orders/shapes';

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<OrderMenu>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.OrderEnter);
    const { dishes, packages } = await readCatalogue(scope);
    response.json({ dishes, packages });
}
