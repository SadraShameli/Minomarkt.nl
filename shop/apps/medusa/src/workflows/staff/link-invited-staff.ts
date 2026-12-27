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
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { logAction } from '../access/log-action.ts';
import { withStaffLock } from './staff-lock.ts';
import { staffOf } from './staff-rules.ts';

export interface LinkInvitedStaffInput {
    readonly userId: string;
}

const linkStep = createStep(
    'link-user-to-staff-member',
    async ({ userId }: LinkInvitedStaffInput, { container }) => {
        const users = container.resolve(Modules.USER);
        const staff = staffOf(container);
        const nothing = new StepResponse<{ staffId: string | null }, string>({
            staffId: null,
        });
        const [user] = await users.listUsers({ id: userId }, { take: 1 });
        if (!user) {
            return nothing;
        }
        const email = user.email.toLowerCase();
        const [members, invites] = await Promise.all([
            staff.listStaffMembers(
                { email, removed_at: null, user_id: null },
                { select: ['id'], take: 1 },
            ),
            users.listInvites({ email }, { select: ['id'], take: 1 }),
        ]);
        const [member] = members;
        if (!member || invites.length > 0) {
            return nothing;
        }
        await staff.updateStaffMembers({ id: member.id, user_id: userId });
        return new StepResponse<{ staffId: string | null }, string>(
            { staffId: member.id },
            member.id,
        );
    },
    async (staffId, { container }) => {
        if (staffId) {
            await staffOf(container).updateStaffMembers({
                id: staffId,
                user_id: null,
            });
        }
    },
);

export const linkInvitedStaff = createWorkflow(
    'link-invited-staff',
    (input: WorkflowData<LinkInvitedStaffInput>) => {
        const linked = withStaffLock(() => linkStep(input));
        when({ linked }, ({ linked: { staffId } }) => staffId !== null).then(
            () => {
                logAction(
                    transform({ input, linked }, (given) => ({
                        action: StaffAction.StaffChange,
                        channel: Channel.System,
                        details: { work: 'accept' },
                        key: `staff-accept:${given.input.userId}`,
                        person: { kind: ActorKind.System },
                        result: ActionResult.Done,
                        subject: given.linked.staffId,
                    })),
                );
            },
        );
        return new WorkflowResponse(linked);
    },
);
