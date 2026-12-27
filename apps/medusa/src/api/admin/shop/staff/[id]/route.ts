import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '~/lib/problem';
import { actorOf } from '~/modules/staff/access/log';
import { requireStaff } from '~/modules/staff/access/require-staff';
import { readStaff, type StaffOverview } from '~/modules/staff/overview';
import { readAct } from '~/workflows/customers/staff-act';
import { readBody } from '~/workflows/settings/input';
import {
    type StaffAnswer,
    startChangingStaff,
} from '~/workflows/staff/change-staff';
import { StaffRequest } from '~/workflows/staff/staff-input';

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

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<StaffAnswer>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.StaffChange);
    const answer = await startChangingStaff(
        scope,
        person,
        readBody(Id, params.id),
        readAct(StaffRequest, body),
    );
    response.set('cache-control', 'no-store').json(answer);
}
