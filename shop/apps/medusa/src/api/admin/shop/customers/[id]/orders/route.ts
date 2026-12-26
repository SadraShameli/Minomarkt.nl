import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../../modules/staff/access/require-staff.ts';
import { readAct } from '../../../../../../workflows/customers/staff-act.ts';
import {
    type ClaimedOrder,
    ClaimOrderInput,
    startClaiming,
} from '../../../../../../workflows/customers/start-claiming.ts';
import { readBody } from '../../../../../../workflows/settings/input.ts';

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<ClaimedOrder>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CustomerClaim);
    response.json(
        await startClaiming(
            scope,
            { channel: Channel.Dashboard, person },
            readBody(Id, params.id),
            readAct(ClaimOrderInput, body),
        ),
    );
}
