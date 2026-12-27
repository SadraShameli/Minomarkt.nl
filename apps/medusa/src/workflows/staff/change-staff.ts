import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import * as z from 'zod';

import { readEnvironment } from '~/environment';
import { throwProblem } from '~/lib/problem';
import { ReleaseResult } from '~/modules/lettermint/service';
import { askOrRun, type Confirmed } from '~/modules/staff/access/ask-or-run';
import { actorOf } from '~/modules/staff/access/log';
import { resetSecondStep } from '~/workflows/access/reset-second-step';
import { releaseAddress } from '~/workflows/messages/release-address';

import { inviteStaff } from './invite-staff';
import { inviteStaffAgain } from './invite-staff-again';
import { removeStaff } from './remove-staff';
import { saveStaff } from './save-staff';
import { sendPasswordLink } from './send-password-link';
import {
    NewStaff,
    NoMail,
    type StaffChanges,
    StaffRequest,
    StaffWork,
} from './staff-input';
import {
    readBlockedEmails,
    readNoMail,
    requireStaffMail,
} from './staff-mail';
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
    readonly noMail: NoMail | null;
    readonly released: ReleaseResult | null;
    readonly waitsForEmail: boolean;
}

const DONE: StaffAnswer = {
    link: null,
    noMail: null,
    released: null,
    waitsForEmail: false,
};

const HAND_OVER = 'Je ziet hierna de link. Geef die zelf door.';

const SAVE_AGAIN = {
    [NoMail.Blocked]:
        'Geef het adres daarna vrij in de lijst en sla het opnieuw op, of vul een ander adres in.',
    [NoMail.Off]: 'Zet die mail aan en sla het adres daarna opnieuw op.',
} as const satisfies Readonly<Record<NoMail, string>>;

function noMailLine(noMail: NoMail, email: string): string {
    return noMail === NoMail.Blocked
        ? `Er gaat geen mail naar ${email}, want dat adres is geblokkeerd.`
        : 'Er gaat geen mail uit, want die staat uit bij de instellingen.';
}

async function linesOfInvitation(
    scope: MedusaContainer,
    email: string,
    mailed: string,
    notMailed: string,
): Promise<string[]> {
    const noMail = await readNoMail(scope, email, MessageKind.StaffInvite);
    return noMail === null
        ? [mailed]
        : [notMailed, noMailLine(noMail, email), HAND_OVER];
}

async function linesOfEmail(
    scope: MedusaContainer,
    { email, name }: Member,
    asked: string,
): Promise<string[]> {
    if (asked === email) {
        return [
            `${name} blijft inloggen met ${email}. Een ander adres dat nog wacht, telt niet meer.`,
        ];
    }
    const noMail = await readNoMail(
        scope,
        asked,
        MessageKind.StaffEmailConfirm,
    );
    return [
        `Het nieuwe e-mailadres telt pas als ${name} het heeft bevestigd.`,
        ...(noMail === null
            ? []
            : [noMailLine(noMail, asked), SAVE_AGAIN[noMail]]),
    ];
}

async function requireBlockedEmails(
    scope: MedusaContainer,
    { asked_email: askedEmail, email }: Member,
): Promise<string[]> {
    const blocked = await readBlockedEmails(scope, [email, askedEmail]);
    return blocked.length > 0
        ? blocked
        : throwProblem(ProblemCode.AlreadyDone, {
              at: null,
              person: null,
              state: null,
          });
}

async function linesOfRelease(
    scope: MedusaContainer,
    member: Member,
): Promise<string[]> {
    const blocked = await requireBlockedEmails(scope, member);
    const { asked_email: askedEmail, name, user_id: userId } = member;
    return [
        `We mogen weer mailen naar ${blocked.join(' en ')}.`,
        `Doe dit alleen als ${name} zegt dat het adres weer werkt.`,
        ...(userId === null ? ['Stuur daarna een nieuwe uitnodiging.'] : []),
        ...(askedEmail !== null && blocked.includes(askedEmail)
            ? [
                  'Sla het nieuwe adres daarna opnieuw op. Dan gaat er een mail naartoe.',
              ]
            : []),
    ];
}

async function linesOfSave(
    scope: MedusaContainer,
    member: Member,
    changes: StaffChanges,
): Promise<string[]> {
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
            : await linesOfEmail(scope, member, changes.email)),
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
            return linesOfInvitation(
                scope,
                email,
                `${name} krijgt een nieuwe link op ${email}. De oude link stopt.`,
                `Er komt een nieuwe link voor ${name}. De oude link stopt.`,
            );
        }
        case StaffWork.PasswordLink: {
            await requireStaffMail(
                scope,
                email,
                MessageKind.StaffPasswordReset,
            );
            return [
                `${name} krijgt een link voor een nieuw wachtwoord op ${email}.`,
            ];
        }
        case StaffWork.ReleaseAddress: {
            return linesOfRelease(scope, member);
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
            const lines = await linesOfSave(scope, member, request);
            return lines.length > 0
                ? lines
                : [`De gegevens van ${name} worden aangepast.`];
        }
    }
}

function linkOf(address: string): string {
    return new URL(`/app${address}`, readEnvironment().DASHBOARD_ADDRESS).href;
}

async function release(
    scope: MedusaContainer,
    { channel, key, person, staffId }: StaffAct & { readonly staffId: string },
): Promise<ReleaseResult> {
    const member = await requireMember(scope, staffId);
    const blocked = await requireBlockedEmails(scope, member);
    let released: ReleaseResult = ReleaseResult.Released;
    for (const [place, email] of blocked.entries()) {
        const { result } = await releaseAddress(scope).run({
            input: {
                action: StaffAction.StaffChange,
                actor: actorOf(person),
                channel,
                email,
                key: `${key}:${place}`,
                subject: staffId,
            },
        });
        if (result !== ReleaseResult.Released) {
            released = result;
        }
    }
    return released;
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
            const { email } = await requireMember(scope, act.staffId);
            return {
                ...DONE,
                link: linkOf(result.address),
                noMail: await readNoMail(scope, email, MessageKind.StaffInvite),
            };
        }
        case StaffWork.Save: {
            const { seen, work: _work, ...changes } = request;
            const { result } = await saveStaff(scope).run({
                input: { ...act, changes, seen },
            });
            const { waitsForEmail } = result;
            return {
                ...DONE,
                noMail:
                    waitsForEmail && changes.email !== undefined
                        ? await readNoMail(
                              scope,
                              changes.email,
                              MessageKind.StaffEmailConfirm,
                          )
                        : null,
                waitsForEmail,
            };
        }
        case StaffWork.PasswordLink: {
            await sendPasswordLink(scope, act);
            return DONE;
        }
        case StaffWork.ReleaseAddress: {
            return { ...DONE, released: await release(scope, act) };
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
            lines: await linesOfInvitation(
                scope,
                wanted.email,
                `${wanted.name} krijgt een uitnodiging op ${wanted.email} en wordt ${ROLE_NAMES[wanted.role]}.`,
                `${wanted.name} wordt uitgenodigd als ${ROLE_NAMES[wanted.role]}.`,
            ),
        }),
        content: z.object({ wanted: NewStaff }),
        run: async ({ wanted }, key) => {
            const { result } = await inviteStaff(scope).run({
                input: { ...act, key, wanted },
            });
            return {
                ...DONE,
                link: linkOf(result.address),
                noMail: await readNoMail(
                    scope,
                    wanted.email,
                    MessageKind.StaffInvite,
                ),
            };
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
