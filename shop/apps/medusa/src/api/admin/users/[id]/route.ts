import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Modules } from '@medusajs/framework/utils';
import { updateUsersWorkflow } from '@medusajs/medusa/core-flows';
import { LONGEST_NAME } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import * as z from 'zod';

import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import { readBody } from '../../../../workflows/settings/input.ts';
import {
    runStaffChange,
    StaffWork,
} from '../../../../workflows/staff/change-staff.ts';
import {
    findMemberOfUser,
    removeUser,
} from '../../../../workflows/staff/medusa-staff.ts';

const NamePart = z.string().trim().max(LONGEST_NAME).nullish();
const UserName = z.object({ first_name: NamePart, last_name: NamePart });

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.StaffChange);
    const { id = '' } = params;
    const wanted = readBody(UserName, body);
    await updateUsersWorkflow(scope).run({
        input: { updates: [{ ...wanted, id }] },
    });
    const user = await scope.resolve(Modules.USER).retrieveUser(id);
    const name = [user.first_name, user.last_name].filter(Boolean).join(' ');
    const staffId = await findMemberOfUser(scope, id);
    if (staffId !== null && name !== '') {
        await runStaffChange(scope, person, {
            changes: { name: name.slice(0, LONGEST_NAME) },
            seen: null,
            staffId,
            work: StaffWork.Save,
        });
    }
    response.json({ user });
}

export async function DELETE(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.StaffChange);
    const { id = '' } = params;
    await removeUser(scope, person, id);
    response.json({ deleted: true, id, object: 'user' });
}
