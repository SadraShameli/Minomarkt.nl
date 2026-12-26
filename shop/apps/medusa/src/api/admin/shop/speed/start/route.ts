import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { SpeedMeasurement } from '@minomarkt/shared/shapes/report';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import { MeasureBody } from '../../../../../workflows/running/measure-input.ts';
import { startSpeed } from '../../../../../workflows/running/measure-speed.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SpeedMeasurement>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.SpeedMeasure);
    response.json(
        await startSpeed(scope, person, readBody(MeasureBody, body)),
    );
}
