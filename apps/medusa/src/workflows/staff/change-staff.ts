import type { MedusaContainer } from '@medusajs/framework/types';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import * as z from 'zod';

import { readEnvironment } from '~/environment';
import { askOrRun, type Confirmed } from '~/modules/staff/access/ask-or-run';
import { actorOf } from '~/modules/staff/access/log';
import { resetSecondStep } from '~/workflows/access/reset-second-step';

import { inviteStaff } from './invite-staff';
import { inviteStaffAgain } from './invite-staff-again';
import { removeStaff } from './remove-staff';
import { saveStaff } from './save-staff';
import { sendPasswordLink } from './send-password-link';
import {
    NewStaff,
    type StaffChanges,
    StaffRequest,
    StaffWork,
} from './staff-input';
import {
    type Member,
    requireMember,
    requireSeenMember,
    type StaffAct,
} from './staff-rules';

export const ROLE_NAMES = {
    [Role.Owner]: 'eigenaar',
    [Role.Staff]: 'medewerker',
} as const satisfies Readonly<Record<Role, string>>;

export interface StaffAnswer {
    readonly link: string | null;
    readonly waitsForEmail: boolean;
}

const DONE: StaffAnswer = { link: null, waitsForEmail: false };

function lineOfEmail({ email, name }: Member, asked: string): string {
    return asked === email
        ? `${name} blijft inloggen met ${email}. Een ander adres dat nog wacht, telt niet meer.`
        : `Het nieuwe e-mailadres telt pas als ${name} het heeft bevestigd.`;
}

function linesOfSave(member: Member, changes: StaffChanges) {
    const { name, on, role } = member;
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
            : [lineOfEmail(member, changes.email)]),
    ];
}

async function linesOf(
    scope: MedusaContainer,
    staffId: string,
    request: StaffRequest,
): Promise<string[]> {
    const member = await requireMember(scope, staffId);
    const { email, name } = member;
    switch (request.work) {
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
            requireSeenMember(member, request.seen);
            const lines = linesOfSave(member, request);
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
    act: StaffAct & { readonly staffId: string },
    request: StaffRequest,
): Promise<StaffAnswer> {
    switch (request.work) {
        case StaffWork.InviteAgain: {
            const { result } = await inviteStaffAgain(scope).run({
                input: act,
            });
            return { ...DONE, link: linkOf(result.address) };
        }
        case StaffWork.Save: {
            const { seen, work: _work, ...changes } = request;
            const { result } = await saveStaff(scope).run({
                input: { ...act, changes, seen },
            });
            return { ...DONE, waitsForEmail: result.waitsForEmail };
        }
        case StaffWork.PasswordLink: {
            await sendPasswordLink(scope, act);
            return DONE;
        }
        case StaffWork.Remove: {
            await removeStaff(scope).run({ input: act });
            return DONE;
        }
        case StaffWork.SecondStep: {
            await resetSecondStep(scope).run({
                input: { ...act, person: actorOf(act.person) },
            });
            return DONE;
        }
    }
}

export function startInviting(
    scope: MedusaContainer,
    person: StaffPerson,
    body: Confirmed | NewStaff,
): Promise<StaffAnswer> {
    const act = { channel: Channel.Dashboard, person };
    return askOrRun(scope, act, body, {
        action: StaffAction.StaffChange,
        ask: async (wanted) => ({
            content: { wanted },
            lines: [
                `${wanted.name} krijgt een uitnodiging op ${wanted.email} en wordt ${ROLE_NAMES[wanted.role]}.`,
            ],
        }),
        content: z.object({ wanted: NewStaff }),
        run: async ({ wanted }, key) => {
            const { result } = await inviteStaff(scope).run({
                input: { ...act, key, wanted },
            });
            return { ...DONE, link: linkOf(result.address) };
        },
        subject: null,
    });
}

export function startChangingStaff(
    scope: MedusaContainer,
    person: StaffPerson,
    staffId: string,
    body: Confirmed | StaffRequest,
): Promise<StaffAnswer> {
    const act = { channel: Channel.Dashboard, person };
    return askOrRun(scope, act, body, {
        action: StaffAction.StaffChange,
        ask: async (request) => ({
            content: { request, staffId },
            lines: await linesOf(scope, staffId, request),
        }),
        content: z.object({
            request: StaffRequest,
            staffId: z.literal(staffId),
        }),
        run: ({ request }, key) =>
            carryOut(scope, { ...act, key, staffId }, request),
        subject: staffId,
    });
}
