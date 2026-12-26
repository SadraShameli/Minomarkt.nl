import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    deleteInvitesWorkflow,
    removeUserAccountWorkflow,
} from '@medusajs/medusa/core-flows';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel, Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '../../lib/problem.ts';
import { actorOf, writeLog } from '../../modules/staff/access/log.ts';
import { runStaffChange, StaffWork } from './change-staff.ts';
import type { NewStaff } from './staff-input.ts';
import { staffOf } from './staff-rules.ts';

export function wantedFromEmail(email: string): NewStaff {
    const address = email.trim().toLowerCase();
    return {
        email: address,
        name: address.split('@', 1).join(''),
        role: Role.Staff,
        telegramNumbers: [],
    };
}

export async function findInvited(
    scope: MedusaContainer,
    inviteId: string,
): Promise<string | null> {
    const [invite] = await scope
        .resolve(Modules.USER)
        .listInvites({ id: inviteId }, { select: ['email'], take: 1 });
    if (!invite) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const [member] = await staffOf(scope).listStaffMembers(
        { email: invite.email, removed_at: null, user_id: null },
        { select: ['id'], take: 1 },
    );
    return member?.id ?? null;
}

export async function findMemberOfUser(
    scope: MedusaContainer,
    userId: string,
): Promise<string | null> {
    const [member] = await staffOf(scope).listStaffMembers(
        { removed_at: null, user_id: userId },
        { select: ['id'], take: 1 },
    );
    return member?.id ?? null;
}

async function noteRemoval(
    scope: MedusaContainer,
    person: StaffPerson,
    subject: string,
): Promise<void> {
    await writeLog(scope, {
        action: StaffAction.StaffChange,
        channel: Channel.Dashboard,
        details: { work: StaffWork.Remove },
        key: randomUUID(),
        person: actorOf(person),
        result: ActionResult.Done,
        subject,
    });
}

export async function removeInvitation(
    scope: MedusaContainer,
    person: StaffPerson,
    inviteId: string,
): Promise<void> {
    const staffId = await findInvited(scope, inviteId);
    if (staffId !== null) {
        const work = StaffWork.Remove;
        await runStaffChange(scope, person, { staffId, work });
        return;
    }
    await deleteInvitesWorkflow(scope).run({ input: { ids: [inviteId] } });
    await noteRemoval(scope, person, inviteId);
}

export async function removeUser(
    scope: MedusaContainer,
    person: StaffPerson,
    userId: string,
): Promise<void> {
    const staffId = await findMemberOfUser(scope, userId);
    if (staffId !== null) {
        const work = StaffWork.Remove;
        await runStaffChange(scope, person, { staffId, work });
        return;
    }
    if (person.userId === userId) {
        throwProblem(ProblemCode.NotAllowed, {});
    }
    await removeUserAccountWorkflow(scope).run({ input: { userId } });
    await noteRemoval(scope, person, userId);
}
