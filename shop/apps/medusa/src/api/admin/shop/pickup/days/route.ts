import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import {
    type PickupDaysForStaff,
    readPickupDays,
} from '../../../../../workflows/staff-orders/read/pickup-days.ts';

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<PickupDaysForStaff>,
): Promise<void> {
    await requireStaff(scope, auth);
    response.json(await readPickupDays(scope));
}
