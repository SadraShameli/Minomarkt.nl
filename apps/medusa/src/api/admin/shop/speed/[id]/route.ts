import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '~/modules/staff/access/require-staff';
import { RemoveMeasurementBody } from '~/workflows/running/measure-input';
import { removeSpeed } from '~/workflows/running/measure-speed';
import { readBody } from '~/workflows/settings/input';

export async function DELETE(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ readonly removed: number }>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.SpeedMeasure);
    const removed = await removeSpeed(
        scope,
        person,
        readBody(Id, params.id),
        readBody(RemoveMeasurementBody, body ?? {}),
    );
    response.json({ removed });
}
