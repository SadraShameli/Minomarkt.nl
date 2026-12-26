import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { actorOf } from '../../../../modules/staff/access/log.ts';
import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import {
    readStaff,
    type StaffOverview,
} from '../../../../modules/staff/overview.ts';
import {
    type StaffAnswer,
    StaffWork,
} from '../../../../workflows/staff/change-staff.ts';
import { NewStaff } from '../../../../workflows/staff/staff-input.ts';
import { startStaffChange } from './start-change.ts';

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

export function POST(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<StaffAnswer>,
): Promise<void> {
    const work = StaffWork.Invite;
    return startStaffChange(request, response, { work }, NewStaff, (wanted) => ({
        wanted,
        work,
    }));
}
