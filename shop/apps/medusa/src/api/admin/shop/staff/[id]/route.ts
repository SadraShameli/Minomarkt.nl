import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '~/lib/problem';
import { actorOf } from '~/modules/staff/access/log';
import { requireStaff } from '~/modules/staff/access/require-staff';
import {
    readStaff,
    type StaffOverview,
} from '~/modules/staff/overview';
import {
    type StaffAnswer,
    StaffWork,
} from '~/workflows/staff/change-staff';
import { SeenStaffChanges } from '~/workflows/staff/staff-input';
import { NoDetails, startStaffChange } from '../start-change.ts';

export async function GET(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<StaffOverview>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.StaffChange);
    const [found] = await readStaff(
        scope,
        { channel: Channel.Dashboard, person: actorOf(person) },
        { id: params.id ?? '' },
    );
    response.json(found ?? throwProblem(ProblemCode.NotFound, {}));
}

export function POST(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<StaffAnswer>,
): Promise<void> {
    const about = { staffId: request.params.id ?? '', work: StaffWork.Save };
    return startStaffChange(
        request,
        response,
        about,
        SeenStaffChanges,
        ({ seen, ...changes }) => ({ ...about, changes, seen }),
    );
}

export function DELETE(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<StaffAnswer>,
): Promise<void> {
    const about = { staffId: request.params.id ?? '', work: StaffWork.Remove };
    return startStaffChange(request, response, about, NoDetails, () => about);
}
