import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';

import { requireStaff } from '~/modules/staff/access/require-staff';
import {
    type PickupDaysForStaff,
    readPickupDays,
} from '~/workflows/staff-orders/read/pickup-days';

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<PickupDaysForStaff>,
): Promise<void> {
    await requireStaff(scope, auth);
    response.json(await readPickupDays(scope));
}
