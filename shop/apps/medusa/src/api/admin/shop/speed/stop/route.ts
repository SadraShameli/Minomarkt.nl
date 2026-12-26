import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import { stopSpeed } from '../../../../../workflows/running/measure-speed.ts';

export async function POST(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ readonly isStopped: boolean }>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.SpeedMeasure);
    response.json({ isStopped: await stopSpeed(scope, person) });
}
