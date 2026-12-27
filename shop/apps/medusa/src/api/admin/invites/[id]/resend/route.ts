import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '~/lib/problem';
import { requireStaff } from '~/modules/staff/access/require-staff';
import {
    runStaffChange,
    StaffWork,
} from '~/workflows/staff/change-staff';
import { findInvited } from '~/workflows/staff/medusa-staff';
import { readInvites } from '~/api/admin/invites/read-invites';

export async function POST(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.StaffChange);
    const { id = '' } = params;
    const staffId =
        (await findInvited(scope, id)) ??
        throwProblem(ProblemCode.NotFound, {});
    await runStaffChange(scope, person, {
        staffId,
        work: StaffWork.InviteAgain,
    });
    const { data } = await readInvites(scope, { filters: { id } });
    response.json({ invite: data[0] });
}
