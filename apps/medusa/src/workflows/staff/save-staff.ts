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
import { requestVerificationWorkflow } from '@medusajs/medusa/core-flows';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { filled } from '~/lib/filled';
import { throwProblem } from '~/lib/problem';
import { actorOf } from '~/modules/staff/access/log';

import { logAction } from '../access/log-action.ts';
import { readIdentity, writeStaffEmail } from './change-email.ts';
import { saveNumbersStep } from './save-numbers.ts';
import type { StaffChanges } from './staff-input.ts';
import { withStaffLock } from './staff-lock.ts';
import {
    refuseLosingLastOwner,
    refuseOneself,
    refuseUsedEmail,
    requireMember,
    requireSeenMember,
    type StaffAct,
    staffOf,
} from './staff-rules.ts';

const EMAIL_ENTITY = 'email';
const CODE_PROVIDER = 'token';

export interface SaveStaffInput extends StaffAct {
    readonly changes: StaffChanges;
    readonly seen: string | null;
    readonly staffId: string;
}

interface AskedEmail {
    readonly email: string;
    readonly identityId: string;
    readonly staffId: string;
    readonly userId: string;
}

const saveMemberStep = createStep(
    'save-staff-member',
    async (
        { changes, person, seen, staffId }: SaveStaffInput,
        { container },
    ) => {
        const member = await requireMember(container, staffId);
        requireSeenMember(member, seen);
        const role = changes.role ?? member.role;
        const on = changes.on ?? member.on;
        const losesPower =
            (member.role === Role.Owner && role !== Role.Owner) ||
            (member.on && !on);
        if (losesPower) {
            refuseOneself(person, staffId);
            await refuseLosingLastOwner(container, member);
        }
        const next = {
            id: staffId,
            name: changes.name ?? member.name,
            on,
            role,
            sessions_valid_after: losesPower
                ? new Date()
                : member.sessions_valid_after,
        };
        await staffOf(container).updateStaffMembers(next);
        return new StepResponse(
            {
                fields: (['name', 'on', 'role'] as const).filter(
                    (field) => next[field] !== member[field],
                ),
                on,
                role,
            },
            {
                id: staffId,
                name: member.name,
                on: member.on,
                role: member.role,
                sessions_valid_after: member.sessions_valid_after,
            },
        );
    },
    async (before, { container }) => {
        if (before) {
            await staffOf(container).updateStaffMembers(before);
        }
    },
);

const askEmailStep = createStep(
    'read-new-staff-email',
    async (
        { changes: { email }, staffId }: SaveStaffInput,
        { container },
    ): Promise<StepResponse<AskedEmail | null>> => {
        const member = await requireMember(container, staffId);
        if (email === undefined || email === member.email) {
            return new StepResponse<AskedEmail | null>(null);
        }
        if (member.user_id === null) {
            return throwProblem(ProblemCode.NotPossibleNow, {
                at: null,
                person: null,
                state: null,
            });
        }
        await refuseUsedEmail(container, email);
        const { id: identityId } = await readIdentity(
            container,
            member.user_id,
        );
        return new StepResponse<AskedEmail | null>({
            email,
            identityId,
            staffId,
            userId: member.user_id,
        });
    },
);

const useKnownEmailStep = createStep(
    'use-confirmed-staff-email',
    async (asked: AskedEmail, { container }) => {
        const { email: before } = await container
            .resolve(Modules.USER)
            .retrieveUser(asked.userId);
        await writeStaffEmail(container, asked);
        return new StepResponse(null, { ...asked, email: before });
    },
    async (before, { container }) => {
        if (before) {
            await writeStaffEmail(container, before);
        }
    },
);

export const saveStaff = createWorkflow(
    'save-staff',
    (input: WorkflowData<SaveStaffInput>) => {
        const saved = withStaffLock(() => {
            const member = saveMemberStep(input);
            const numbers = saveNumbersStep(
                transform({ input }, ({ input: { changes, staffId } }) => ({
                    staffId,
                    telegramNumbers: changes.telegramNumbers ?? null,
                })),
            );
            const asked = askEmailStep(input);
            const verification = when(
                'staff-email-changes',
                { asked },
                (given) => given.asked !== null,
            ).then(() =>
                requestVerificationWorkflow.runAsStep({
                    input: transform({ asked }, (given) => ({
                        auth_identity_id: given.asked?.identityId ?? '',
                        code_provider: CODE_PROVIDER,
                        entity_id: given.asked?.email ?? '',
                        entity_type: EMAIL_ENTITY,
                    })),
                }),
            );
            when('staff-email-is-confirmed-before', { verification }, (given) =>
                Boolean(given.verification?.verified_at),
            ).then(() => {
                useKnownEmailStep(
                    transform({ asked }, (given) => {
                        if (given.asked === null) {
                            throw new Error('No other address was asked.');
                        }
                        return given.asked;
                    }),
                );
            });
            return { asked, member, numbers, verification };
        });
        const work = transform(
            {
                asked: saved.asked,
                input,
                member: saved.member,
                numbers: saved.numbers,
                verification: saved.verification,
            },
            ({
                asked,
                input: { channel, key, person, staffId },
                member,
                numbers,
                verification,
            }) => ({
                answer: {
                    waitsForEmail: asked !== null && !verification?.verified_at,
                },
                line: {
                    action: StaffAction.StaffChange,
                    channel,
                    details: {
                        fields: [
                            ...member.fields,
                            ...numbers.fields,
                            ...(asked === null ? [] : ['email']),
                        ],
                        on: member.on,
                        role: member.role,
                        work: 'save',
                    },
                    key,
                    person: actorOf(person),
                    result: ActionResult.Done,
                    subject: staffId,
                },
            }),
        );
        logAction(work.line);
        return new WorkflowResponse(work.answer);
    },
);
