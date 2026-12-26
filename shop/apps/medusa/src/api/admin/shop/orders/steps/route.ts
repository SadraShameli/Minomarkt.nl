import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';
import type { SeveralAnswer } from '../../../../../workflows/staff-orders/shapes.ts';
import {
    stepMany,
    StepManyBody,
} from '../../../../../workflows/staff-orders/step-many.ts';

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SeveralAnswer>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.OrderStepMany);
    response.json(
        await stepMany(
            scope,
            { channel: Channel.Dashboard, person },
            readBody(StepManyBody, body),
        ),
    );
}
