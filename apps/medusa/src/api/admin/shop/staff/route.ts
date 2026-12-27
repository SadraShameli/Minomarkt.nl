import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { actorOf } from '~/modules/staff/access/log';
import { requireStaff } from '~/modules/staff/access/require-staff';
import { readStaff, type StaffOverview } from '~/modules/staff/overview';
import { readAct } from '~/workflows/customers/staff-act';
import {
    type StaffAnswer,
    startInviting,
} from '~/workflows/staff/change-staff';
import { NewStaff } from '~/workflows/staff/staff-input';

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ staff: StaffOverview[] }>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.StaffChange);
    response.json({
        staff: await readStaff(scope, {
            channel: Channel.Dashboard,
            person: actorOf(person),
        }),
    });
}

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<StaffAnswer>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.StaffChange);
    const answer = await startInviting(scope, person, readAct(NewStaff, body));
    response.set('cache-control', 'no-store').json(answer);
}
