import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    deleteInvitesWorkflow,
    removeUserAccountWorkflow,
} from '@medusajs/medusa/core-flows';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { actorOf } from '../../modules/staff/access/log.ts';
import { REQUESTS_MODULE } from '../../modules/requests/index.ts';
import type { RequestsService } from '../../modules/requests/service.ts';
import { logAction } from '../access/log-action.ts';
import { withStaffLock } from './staff-lock.ts';
import {
    refuseLosingLastOwner,
    refuseOneself,
    requireMember,
    type StaffAct,
    staffOf,
} from './staff-rules.ts';

export interface RemoveStaffInput extends StaffAct {
    readonly staffId: string;
}

const closeMemberStep = createStep(
    'close-staff-member',
    async ({ person, staffId }: RemoveStaffInput, { container }) => {
        refuseOneself(person, staffId);
        const member = await requireMember(container, staffId);
        await refuseLosingLastOwner(container, member);
        const staff = staffOf(container);
        const now = new Date();
        const accounts = member.accounts.map(({ id, telegram_user_id }) => ({
            id,
            staff_member_id: staffId,
            telegram_user_id,
        }));
        const invites = await container
            .resolve(Modules.USER)
            .listInvites({ email: member.email }, { select: ['id'] });
        await staff.updateStaffMembers({
            id: staffId,
            on: false,
            removed_at: now,
            sessions_valid_after: now,
        });
        await staff.deleteStaffAccounts(accounts.map(({ id }) => id));
        return new StepResponse(
            {
                inviteIds:
                    member.user_id === null ? invites.map(({ id }) => id) : [],
                userId: member.user_id,
            },
            {
                accounts,
                member: {
                    id: staffId,
                    on: member.on,
                    removed_at: null,
                    sessions_valid_after: member.sessions_valid_after,
                },
            },
        );
    },
    async (before, { container }) => {
        if (before) {
            const staff = staffOf(container);
            await staff.updateStaffMembers(before.member);
            await staff.createStaffAccounts(before.accounts);
        }
    },
);

const freeRequestsStep = createStep(
    'free-requests-of-staff-member',
    async ({ staffId }: RemoveStaffInput, { container }) => {
        const requests = container.resolve<RequestsService>(REQUESTS_MODULE);
        const assigned = await requests.listFormRequests(
            { assigned_to: staffId },
            { select: ['id'], take: null },
        );
        await requests.updateFormRequests(
            assigned.map(({ id }) => ({ assigned_to: null, id })),
        );
        return new StepResponse(undefined, {
            ids: assigned.map(({ id }) => id),
            staffId,
        });
    },
    async (before, { container }) => {
        if (before) {
            await container
                .resolve<RequestsService>(REQUESTS_MODULE)
                .updateFormRequests(
                    before.ids.map((id) => ({
                        assigned_to: before.staffId,
                        id,
                    })),
                );
        }
    },
);

export const removeStaff = createWorkflow(
    'remove-staff',
    (input: WorkflowData<RemoveStaffInput>) => {
        withStaffLock(() => {
            const closed = closeMemberStep(input);
            freeRequestsStep(input);
            when(
                'staff-member-was-invited',
                { closed },
                ({ closed: { inviteIds } }) => inviteIds.length > 0,
            ).then(() => {
                deleteInvitesWorkflow.runAsStep({
                    input: transform({ closed }, (given) => ({
                        ids: given.closed.inviteIds,
                    })),
                });
            });
            when(
                'staff-member-has-user',
                { closed },
                ({ closed: { userId } }) => userId !== null,
            ).then(() => {
                removeUserAccountWorkflow.runAsStep({
                    input: transform({ closed }, (given) => ({
                        userId: given.closed.userId ?? '',
                    })),
                });
            });
        });
        logAction(
            transform({ input }, ({ input: act }) => ({
                action: StaffAction.StaffChange,
                channel: act.channel,
                details: { work: 'remove' },
                key: act.key,
                person: actorOf(act.person),
                result: ActionResult.Done,
                subject: act.staffId,
            })),
        );
        return new WorkflowResponse(undefined);
    },
);
