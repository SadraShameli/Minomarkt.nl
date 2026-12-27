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
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { filled } from '~/lib/filled';
import { throwProblem } from '~/lib/problem';
import { actorOf } from '~/modules/staff/access/log';
import { logAction } from '~/workflows/access/log-action';
import { requireMonthRoom } from '~/workflows/messages/tell-mail-limit';

import {
    readIdentity,
    tellNewStaffEmail,
    writeStaffEmail,
} from './confirm-staff-email';
import type { StaffChanges } from './staff-input';
import {
    refuseLosingLastOwner,
    refuseOneself,
    refuseUsedEmail,
    refuseUsedNumbers,
    requireMember,
    requireSeenMember,
    type StaffAct,
    staffOf,
    withStaffLock,
} from './staff-rules';

export interface SaveNumbersInput {
    readonly staffId: string;
    readonly telegramNumbers: readonly string[] | null;
}

export const saveNumbersStep = createStep(
    'save-staff-numbers',
    async ({ staffId, telegramNumbers }: SaveNumbersInput, { container }) => {
        if (telegramNumbers === null) {
            return new StepResponse({ fields: [] as string[] }, null);
        }
        await refuseUsedNumbers(container, telegramNumbers, staffId);
        const { accounts } = await requireMember(container, staffId);
        const staff = staffOf(container);
        const kept = new Set(
            accounts.map(({ telegram_user_id }) => telegram_user_id),
        );
        const gone = accounts.filter(
            ({ telegram_user_id }) =>
                !telegramNumbers.includes(telegram_user_id),
        );
        const added = await staff.createStaffAccounts(
            telegramNumbers
                .filter((number) => !kept.has(number))
                .map((number) => ({
                    staff_member_id: staffId,
                    telegram_user_id: number,
                })),
        );
        await staff.deleteStaffAccounts(gone.map(({ id }) => id));
        const hasChanged = added.length > 0 || gone.length > 0;
        return new StepResponse(
            { fields: hasChanged ? ['telegramNumbers'] : [] },
            {
                added: added.map(({ id }) => id),
                gone: gone.map(({ id, telegram_user_id }) => ({
                    id,
                    staff_member_id: staffId,
                    telegram_user_id,
                })),
            },
        );
    },
    async (done, { container }) => {
        if (done) {
            const staff = staffOf(container);
            await staff.deleteStaffAccounts(done.added);
            await staff.createStaffAccounts(done.gone);
        }
    },
);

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
    readonly name: string;
    readonly oldEmail: string;
    readonly staffId: string;
    readonly userId: string;
}

interface AskedBefore {
    readonly asked_email: string | null;
    readonly id: string;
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
        const askedEmail =
            changes.email === member.email ? null : member.asked_email;
        const next = {
            asked_email: askedEmail,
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
                fields: [
                    ...(['name', 'on', 'role'] as const).filter(
                        (field) => next[field] !== member[field],
                    ),
                    ...(askedEmail === member.asked_email ? [] : ['email']),
                ],
                on,
                role,
            },
            {
                asked_email: member.asked_email,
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
    'ask-new-staff-email',
    async (
        { changes: { email }, staffId }: SaveStaffInput,
        { container },
    ): Promise<StepResponse<AskedEmail | null, AskedBefore | null>> => {
        const member = await requireMember(container, staffId);
        if (email === undefined || email === member.email) {
            return new StepResponse<AskedEmail | null, AskedBefore | null>(
                null,
                null,
            );
        }
        if (member.user_id === null) {
            return throwProblem(ProblemCode.NotPossibleNow, {
                at: null,
                person: null,
                state: null,
            });
        }
        await refuseUsedEmail(container, email);
        await requireMonthRoom(container, MessageKind.StaffEmailConfirm);
        const { id: identityId } = await readIdentity(
            container,
            member.user_id,
        );
        await staffOf(container).updateStaffMembers({
            asked_email: email,
            id: staffId,
        });
        return new StepResponse<AskedEmail | null, AskedBefore | null>(
            {
                email,
                identityId,
                name: member.name,
                oldEmail: member.email,
                staffId,
                userId: member.user_id,
            },
            { asked_email: member.asked_email, id: staffId },
        );
    },
    async (before, { container }) => {
        if (before) {
            await staffOf(container).updateStaffMembers(before);
        }
    },
);

const useKnownEmailStep = createStep(
    'use-confirmed-staff-email',
    async (asked: AskedEmail, { container }) => {
        const { email: before } = await container
            .resolve(Modules.USER)
            .retrieveUser(asked.userId);
        await writeStaffEmail(container, { ...asked, askedEmail: null });
        return new StepResponse(null, {
            ...asked,
            askedEmail: asked.email,
            email: before,
        });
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
                const known = transform({ asked }, (given) =>
                    filled(given.asked),
                );
                useKnownEmailStep(known);
                tellNewStaffEmail(
                    transform({ input, known }, (given) => ({
                        event: given.input.key,
                        name: given.known.name,
                        newEmail: given.known.email,
                        oldEmail: given.known.oldEmail,
                        staffId: given.known.staffId,
                    })),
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
