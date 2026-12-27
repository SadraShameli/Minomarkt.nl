import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel, Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import * as z from 'zod';

import { readEnvironment } from '~/environment';
import { readProblem, throwProblem } from '~/lib/problem';
import {
    askConfirmation,
    useConfirmation,
} from '~/modules/staff/access/confirm';
import { actorOf, writeLog, writeRefused } from '~/modules/staff/access/log';

import { resetSecondStep } from '../access/reset-second-step.ts';
import { inviteStaffAgain } from './invite-staff-again.ts';
import { inviteStaff } from './invite-staff.ts';
import { removeStaff } from './remove-staff.ts';
import { saveStaff } from './save-staff.ts';
import { sendPasswordLink } from './send-password-link.ts';
import { NewStaff, StaffChanges } from './staff-input.ts';
import {
    type Member,
    requireMember,
    requireSeenMember,
    type StaffAct,
} from './staff-rules.ts';

export const StaffWork = {
    Invite: 'invite',
    InviteAgain: 'invite_again',
    PasswordLink: 'password_link',
    Remove: 'remove',
    Save: 'save',
    SecondStep: 'second_step',
} as const;

export type StaffWork = (typeof StaffWork)[keyof typeof StaffWork];

export const ROLE_NAMES = {
    [Role.Owner]: 'eigenaar',
    [Role.Staff]: 'medewerker',
} as const satisfies Readonly<Record<Role, string>>;

const about = { staffId: Id };

export const StaffChange = z.discriminatedUnion('work', [
    z.object({ wanted: NewStaff, work: z.literal(StaffWork.Invite) }),
    z.object({
        ...about,
        changes: StaffChanges,
        seen: z.string().nullable(),
        work: z.literal(StaffWork.Save),
    }),
    z.object({ ...about, work: z.literal(StaffWork.InviteAgain) }),
    z.object({ ...about, work: z.literal(StaffWork.PasswordLink) }),
    z.object({ ...about, work: z.literal(StaffWork.Remove) }),
    z.object({ ...about, work: z.literal(StaffWork.SecondStep) }),
]);

export type StaffChange = z.infer<typeof StaffChange>;

export interface StaffAnswer {
    readonly link: string | null;
    readonly waitsForEmail: boolean;
}

const DONE: StaffAnswer = { link: null, waitsForEmail: false };

function subjectOf(change: StaffChange): string | null {
    return change.work === StaffWork.Invite ? null : change.staffId;
}

function linesOfSave({ name, on, role }: Member, changes: StaffChanges) {
    return [
        ...(changes.role !== undefined && changes.role !== role
            ? [`${name} wordt ${ROLE_NAMES[changes.role]}.`]
            : []),
        ...(changes.on === false && on
            ? [`${name} kan niet meer inloggen.`]
            : []),
        ...(changes.on === true && !on ? [`${name} kan weer inloggen.`] : []),
        ...(changes.email === undefined
            ? []
            : [
                  `Het nieuwe e-mailadres telt pas als ${name} het heeft bevestigd.`,
              ]),
    ];
}

async function linesOf(
    scope: MedusaContainer,
    change: StaffChange,
): Promise<string[]> {
    if (change.work === StaffWork.Invite) {
        const { email, name, role } = change.wanted;
        return [
            `${name} krijgt een uitnodiging op ${email} en wordt ${ROLE_NAMES[role]}.`,
        ];
    }
    const member = await requireMember(scope, change.staffId);
    const { email, name } = member;
    switch (change.work) {
        case StaffWork.InviteAgain: {
            return [
                `${name} krijgt een nieuwe link op ${email}. De oude link stopt.`,
            ];
        }
        case StaffWork.PasswordLink: {
            return [
                `${name} krijgt een link voor een nieuw wachtwoord op ${email}.`,
            ];
        }
        case StaffWork.Remove: {
            return [
                `${name} kan niet meer inloggen en niets meer doen in Telegram.`,
                'Aanvragen van deze persoon zijn dan van niemand.',
            ];
        }
        case StaffWork.SecondStep: {
            return [
                `${name} wordt uitgelogd en stelt bij het inloggen een nieuwe tweede stap in.`,
            ];
        }
        case StaffWork.Save: {
            requireSeenMember(member, change.seen);
            const lines = linesOfSave(member, change.changes);
            return lines.length > 0
                ? lines
                : [`De gegevens van ${name} worden aangepast.`];
        }
    }
}

function linkOf(address: string): string {
    return new URL(`/app${address}`, readEnvironment().DASHBOARD_ADDRESS).href;
}

async function carryOut(
    scope: MedusaContainer,
    act: StaffAct,
    change: StaffChange,
): Promise<StaffAnswer> {
    switch (change.work) {
        case StaffWork.Invite: {
            const { result } = await inviteStaff(scope).run({
                input: { ...act, wanted: change.wanted },
            });
            return { ...DONE, link: linkOf(result.address) };
        }
        case StaffWork.InviteAgain: {
            const { result } = await inviteStaffAgain(scope).run({
                input: { ...act, staffId: change.staffId },
            });
            return { ...DONE, link: linkOf(result.address) };
        }
        case StaffWork.Save: {
            const { result } = await saveStaff(scope).run({
                input: {
                    ...act,
                    changes: change.changes,
                    seen: change.seen,
                    staffId: change.staffId,
                },
            });
            return { ...DONE, waitsForEmail: result.waitsForEmail };
        }
        case StaffWork.PasswordLink: {
            await sendPasswordLink(scope, { ...act, staffId: change.staffId });
            return DONE;
        }
        case StaffWork.Remove: {
            await removeStaff(scope).run({
                input: { ...act, staffId: change.staffId },
            });
            return DONE;
        }
        case StaffWork.SecondStep: {
            await resetSecondStep(scope).run({
                input: {
                    ...act,
                    person: actorOf(act.person),
                    staffId: change.staffId,
                },
            });
            return DONE;
        }
    }
}

export async function runStaffChange(
    scope: MedusaContainer,
    person: StaffPerson,
    change: StaffChange,
): Promise<StaffAnswer> {
    const act: StaffAct = {
        channel: Channel.Dashboard,
        key: randomUUID(),
        person,
    };
    try {
        return await carryOut(scope, act, change);
    } catch (error) {
        const problem = readProblem(error)?.code;
        const entry = {
            action: StaffAction.StaffChange,
            channel: act.channel,
            details: { problem },
            subject: subjectOf(change),
        } as const;
        if (problem === undefined) {
            await writeLog(scope, {
                ...entry,
                key: act.key,
                person: actorOf(person),
                result: ActionResult.Failed,
            });
        } else {
            await writeRefused(scope, actorOf(person), entry);
        }
        throw error;
    }
}

export async function askStaffChange(
    scope: MedusaContainer,
    person: StaffPerson,
    change: StaffChange,
): Promise<never> {
    return askConfirmation(
        scope,
        person,
        StaffAction.StaffChange,
        change,
        await linesOf(scope, change),
        { subject: subjectOf(change) },
    );
}

export async function confirmStaffChange(
    scope: MedusaContainer,
    person: StaffPerson,
    confirmation: string,
    expected: { readonly staffId?: string; readonly work: StaffWork },
): Promise<StaffAnswer> {
    const change = StaffChange.parse(
        await useConfirmation(scope, person, confirmation, {
            action: StaffAction.StaffChange,
            channel: Channel.Dashboard,
        }),
    );
    return change.work === expected.work &&
        subjectOf(change) === (expected.staffId ?? null)
        ? runStaffChange(scope, person, change)
        : throwProblem(ProblemCode.NotFound, {});
}
