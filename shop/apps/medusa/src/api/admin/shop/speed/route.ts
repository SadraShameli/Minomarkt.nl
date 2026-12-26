import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import {
    showMeasurements,
    type ShownMeasurements,
} from '../../../../workflows/running/measure-speed.ts';

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<ShownMeasurements>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.SpeedMeasure);
    response
        .set('cache-control', 'no-store')
        .json(await showMeasurements());
}
