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
    createInvitesWorkflow,
    refreshInviteTokensWorkflow,
} from '@medusajs/medusa/core-flows';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '../../lib/problem.ts';
import { actorOf } from '../../modules/staff/access/log.ts';
import { logAction } from '../access/log-action.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { inviteAddress, inviteMessage } from './invite-staff.ts';
import { withStaffLock } from './staff-lock.ts';
import { requireMember, type StaffAct } from './staff-rules.ts';

export interface InviteStaffAgainInput extends StaffAct {
    readonly staffId: string;
}

const readInvitedStep = createStep(
    'read-invited-staff',
    async ({ staffId }: InviteStaffAgainInput, { container }) => {
        const { email, id, name, on, user_id } = await requireMember(
            container,
            staffId,
        );
        if (user_id !== null || !on) {
            throwProblem(ProblemCode.NotPossibleNow, {
                at: null,
                person: null,
                state: null,
            });
        }
        const [invite] = await container
            .resolve(Modules.USER)
            .listInvites({ email }, { select: ['id'], take: 1 });
        return new StepResponse({
            inviteId: invite?.id ?? null,
            member: { email, id, name },
        });
    },
);

export const inviteStaffAgain = createWorkflow(
    'invite-staff-again',
    (input: WorkflowData<InviteStaffAgainInput>) => {
        const { invites, member } = withStaffLock(() => {
            const found = readInvitedStep(input);
            const refreshed = when(
                'invitation-exists',
                { found },
                ({ found: { inviteId } }) => inviteId !== null,
            ).then(() =>
                refreshInviteTokensWorkflow.runAsStep({
                    input: transform({ found }, ({ found: { inviteId } }) => ({
                        invite_ids: inviteId === null ? [] : [inviteId],
                    })),
                }),
            );
            const made = when(
                'invitation-is-gone',
                { found },
                ({ found: { inviteId } }) => inviteId === null,
            ).then(() =>
                createInvitesWorkflow.runAsStep({
                    input: transform({ found }, (given) => ({
                        invites: [{ email: given.found.member.email }],
                    })),
                }),
            );
            return {
                invites: transform(
                    { made, refreshed },
                    (given) => given.refreshed ?? given.made ?? [],
                ),
                member: found.member,
            };
        });
        const work = transform(
            { input, invites, member },
            ({
                input: { channel, key, person, staffId },
                invites: [invite],
                member: invited,
            }) => {
                if (!invite) {
                    throw new Error('Medusa gave no invitation back');
                }
                return {
                    address: inviteAddress(invite.token),
                    line: {
                        action: StaffAction.StaffChange,
                        channel,
                        details: { work: 'invite_again' },
                        key,
                        person: actorOf(person),
                        result: ActionResult.Done,
                        subject: staffId,
                    },
                    message: inviteMessage(invited, invite),
                };
            },
        );
        queueMessage(work.message);
        logAction(work.line);
        return new WorkflowResponse(
            transform({ work }, ({ work: { address } }) => ({ address })),
        );
    },
);
