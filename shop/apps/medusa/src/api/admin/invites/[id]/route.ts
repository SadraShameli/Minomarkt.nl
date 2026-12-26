import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '../../../../lib/problem.ts';
import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import { removeInvitation } from '../../../../workflows/staff/medusa-staff.ts';
import { readInvites } from '../read-invites.ts';

export async function GET(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.StaffChange);
    const { data } = await readInvites(scope, { filters: { id: params.id } });
    response.json({
        invite: data[0] ?? throwProblem(ProblemCode.NotFound, {}),
    });
}

export async function DELETE(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.StaffChange);
    const { id = '' } = params;
    await removeInvitation(scope, person, id);
    response.json({ deleted: true, id, object: 'invite' });
}
