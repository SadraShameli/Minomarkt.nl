import { randomUUID } from 'node:crypto';

import {
    createInvitesWorkflow,
    refreshInviteTokensWorkflow,
} from '@medusajs/core-flows';
import type { ExecArgs, MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { LONGEST_EMAIL } from '@minomarkt/shared/shapes/basics';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readEnvironment } from '../environment.ts';
import { writeLog } from '../modules/staff/access/log.ts';
import { findMember } from '../modules/staff/access/staff-person.ts';
import { STAFF_MODULE } from '../modules/staff/index.ts';
import type { StaffService } from '../modules/staff/service.ts';
import { resetSecondStep } from '../workflows/access/reset-second-step.ts';

const SIGN_IN = '/app/login';
const INVITATION = '/app/invite';

export const NewOwner = z.strictObject({
    email: z.string().trim().toLowerCase().max(LONGEST_EMAIL).pipe(z.email()),
    name: z.string().trim().min(1).max(100),
});

export type NewOwner = z.infer<typeof NewOwner>;

export const OwnerWork = {
    Invited: 'invited',
    Made: 'made',
    Reset: 'reset',
} as const;

export type OwnerWork = (typeof OwnerWork)[keyof typeof OwnerWork];

export interface OwnerLink {
    readonly link: string;
    readonly work: OwnerWork;
}

const EXPLAINED: Readonly<Record<OwnerWork, string>> = {
    [OwnerWork.Invited]: 'The owner is invited. Open this link once:',
    [OwnerWork.Made]: 'This person is the owner now. Sign in at:',
    [OwnerWork.Reset]:
        'The second step is off and every session has ended. Sign in at:',
};

function linkTo(path: string, token?: string): string {
    const link = new URL(path, readEnvironment().DASHBOARD_ADDRESS);
    if (token !== undefined) {
        link.searchParams.set('token', token);
    }
    return link.href;
}

async function listOwners(scope: MedusaContainer) {
    const members = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listStaffMembers(
            { on: true, removed_at: null, role: Role.Owner },
            { select: ['id'] },
        );
    const found = await Promise.all(
        members.map(({ id }) => findMember(scope, { id })),
    );
    return found.filter((owner) => owner !== null);
}

async function invite(
    scope: MedusaContainer,
    email: string,
): Promise<OwnerLink> {
    const invites = await scope.resolve(Modules.USER).listInvites({ email });
    const known = invites.find(({ accepted }) => !accepted);
    const { result } = known
        ? await refreshInviteTokensWorkflow(scope).run({
              input: { invite_ids: [known.id] },
          })
        : await createInvitesWorkflow(scope).run({
              input: { invites: [{ email }] },
          });
    const [invitation] = result;
    if (!invitation) {
        throw new Error('Medusa made no invitation.');
    }
    return {
        link: linkTo(INVITATION, invitation.token),
        work: OwnerWork.Invited,
    };
}

async function saveOwner(
    scope: MedusaContainer,
    { email, name }: NewOwner,
    userId: string | null,
): Promise<void> {
    const staff = scope.resolve<StaffService>(STAFF_MODULE);
    const [known] = await staff.listStaffMembers(
        { email, removed_at: null },
        { take: 1 },
    );
    const owner = {
        email,
        name,
        on: true,
        role: Role.Owner,
        sessions_valid_after: new Date(),
        user_id: userId,
    };
    const { id } = known
        ? await staff.updateStaffMembers({ ...owner, id: known.id })
        : await staff.createStaffMembers(owner);
    await writeLog(scope, {
        action: StaffAction.StaffChange,
        channel: Channel.System,
        details: { on: true, role: Role.Owner, work: 'first_owner' },
        key: randomUUID(),
        person: { kind: ActorKind.System },
        result: ActionResult.Done,
        subject: id,
    });
}

export async function planOwner(
    scope: MedusaContainer,
    wanted: NewOwner,
) {
    const owners = await listOwners(scope);
    const [owner] = owners;
    if (owners.length > 1 || (owner && owner.email !== wanted.email)) {
        throw new Error(
            `There is another owner. They can do this on the page "Medewerkers": ${linkTo('/app/settings/medewerkers')}`,
        );
    }
    if (owner?.user_id) {
        return { owner, work: OwnerWork.Reset };
    }
    const [user] = await scope
        .resolve(Modules.USER)
        .listUsers({ email: wanted.email }, { select: ['id'], take: 1 });
    return user
        ? { user, work: OwnerWork.Made }
        : { isNew: !owner, work: OwnerWork.Invited };
}

export async function makeOwner(
    scope: MedusaContainer,
    wanted: NewOwner,
): Promise<OwnerLink> {
    const plan = await planOwner(scope, wanted);
    if (plan.work === OwnerWork.Reset) {
        await resetSecondStep(scope).run({
            input: {
                channel: Channel.System,
                key: randomUUID(),
                person: { kind: ActorKind.System },
                staffId: plan.owner.id,
            },
        });
        return { link: linkTo(SIGN_IN), work: plan.work };
    }
    if (plan.work === OwnerWork.Made) {
        await saveOwner(scope, wanted, plan.user.id);
        return { link: linkTo(SIGN_IN), work: plan.work };
    }
    const made = await invite(scope, wanted.email);
    if (plan.isNew) {
        await saveOwner(scope, wanted, null);
    }
    return made;
}

export default async function run({
    args,
    container,
}: ExecArgs): Promise<void> {
    const [email, ...name] = args;
    const wanted = NewOwner.safeParse({ email, name: name.join(' ') });
    if (!wanted.success) {
        throw new Error('Give an email address and a name.');
    }
    const { link, work } = await makeOwner(container, wanted.data);
    container
        .resolve(ContainerRegistrationKeys.LOGGER)
        .info(`${EXPLAINED[work]} ${link}`);
}
