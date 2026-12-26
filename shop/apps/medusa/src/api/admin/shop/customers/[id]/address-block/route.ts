import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../../modules/staff/access/require-staff.ts';
import {
    type ReleasedAddress,
    startReleasingAddress,
} from '../../../../../../workflows/customers/release-blocked-address.ts';
import {
    NothingElse,
    readAct,
} from '../../../../../../workflows/customers/staff-act.ts';
import { readBody } from '../../../../../../workflows/settings/input.ts';

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<ReleasedAddress>,
): Promise<void> {
    const person = await requireStaff(
        scope,
        auth,
        StaffAction.CustomerCorrect,
    );
    response.json(
        await startReleasingAddress(
            scope,
            { channel: Channel.Dashboard, person },
            readBody(Id, params.id),
            readAct(NothingElse, body ?? {}),
        ),
    );
}
