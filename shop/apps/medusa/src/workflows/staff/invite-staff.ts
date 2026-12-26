import type { InviteDTO } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { createInvitesWorkflow } from '@medusajs/medusa/core-flows';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { actorOf } from '../../modules/staff/access/log.ts';
import { logAction } from '../access/log-action.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { saveNumbersStep } from './save-numbers.ts';
import type { NewStaff } from './staff-input.ts';
import { withStaffLock } from './staff-lock.ts';
import {
    firstNameOf,
    refuseUsedEmail,
    type StaffAct,
    staffOf,
} from './staff-rules.ts';

export interface InviteStaffInput extends StaffAct {
    readonly wanted: NewStaff;
}

interface Invited {
    readonly email: string;
    readonly id: string;
    readonly name: string;
}

export function inviteAddress(token: string): string {
    return `/invite?${new URLSearchParams({ token })}`;
}

export function inviteMessage(
    { email, id, name }: Invited,
    invite: Pick<InviteDTO, 'expires_at' | 'id' | 'token'>,
) {
    const expiresAt = new Date(invite.expires_at).toISOString();
    return {
        key: `account:${MessageKind.StaffInvite}:${invite.id}:${expiresAt}`,
        kind: MessageKind.StaffInvite,
        receiver: email,
        subject: { id, type: 'staff_member' },
        values: {
            address: inviteAddress(invite.token),
            expiresAt,
            firstName: firstNameOf(name),
        },
    };
}

const makeMemberStep = createStep(
    'make-staff-member',
    async ({ wanted }: InviteStaffInput, { container }) => {
        const { email, name, role } = wanted;
        await refuseUsedEmail(container, email);
        const { id } = await staffOf(container).createStaffMembers({
            email,
            name,
            role,
        });
        return new StepResponse({ email, id, name }, id);
    },
    async (id, { container }) => {
        if (id) {
            await staffOf(container).deleteStaffMembers(id);
        }
    },
);

export const inviteStaff = createWorkflow(
    'invite-staff',
    (input: WorkflowData<InviteStaffInput>) => {
        const made = withStaffLock(() => {
            const member = makeMemberStep(input);
            saveNumbersStep(
                transform({ input, member }, (given) => ({
                    staffId: given.member.id,
                    telegramNumbers: given.input.wanted.telegramNumbers,
                })),
            );
            const invites = createInvitesWorkflow.runAsStep({
                input: transform({ member }, ({ member: { email } }) => ({
                    invites: [{ email }],
                })),
            });
            return { invites, member };
        });
        const work = transform(
            { input, made },
            ({ input: { channel, key, person, wanted }, made: given }) => {
                const [invite] = given.invites;
                if (!invite) {
                    throw new Error('Medusa gave no invitation back');
                }
                return {
                    address: inviteAddress(invite.token),
                    line: {
                        action: StaffAction.StaffChange,
                        channel,
                        details: { role: wanted.role, work: 'invite' },
                        key,
                        person: actorOf(person),
                        result: ActionResult.Done,
                        subject: given.member.id,
                    },
                    message: inviteMessage(given.member, invite),
                };
            },
        );
        queueMessage(work.message);
        logAction(work.line);
        return new WorkflowResponse(
            transform({ made, work }, (done) => ({
                address: done.work.address,
                staffId: done.made.member.id,
            })),
        );
    },
);
