import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../../modules/staff/access/require-staff.ts';
import {
    type CorrectedPoints,
    PointsCorrection,
    startCorrectingPoints,
} from '../../../../../../workflows/customers/correct-points.ts';
import { readAct } from '../../../../../../workflows/customers/staff-act.ts';
import { readBody } from '../../../../../../workflows/settings/input.ts';

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<CorrectedPoints>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.PointsCorrect);
    response.json(
        await startCorrectingPoints(
            scope,
            { channel: Channel.Dashboard, person },
            readBody(Id, params.id),
            readAct(PointsCorrection, body),
        ),
    );
}
