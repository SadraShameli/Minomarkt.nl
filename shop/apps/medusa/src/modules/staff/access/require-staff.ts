import type { AuthContext } from '@medusajs/framework/http';
import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel, Role } from '@minomarkt/shared/values/people';
import type { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { isIssuedAfter, throwUnauthorized } from '~/lib/session';

import { STAFF_MODULE } from '../index.ts';
import type { StaffService } from '../service.ts';
import { STAFF_ACTIONS } from './actions.ts';
import { actorOf, writeRefused } from './log.ts';
import { findMember, type Member, toStaffPerson } from './staff-person.ts';

const STAFF_ACTOR = 'user';

const MFA_ENABLED = 'enabled';

const PasswordMoment = z.coerce.date();

const justAdmitted = new WeakMap<AuthContext, StaffPerson>();

async function hasSecondStep(
    scope: MedusaContainer,
    identityId: string,
): Promise<boolean> {
    const [factor] = await scope
        .resolve(Modules.AUTH)
        .listAuthMfa(
            { auth_identity_id: identityId, status: MFA_ENABLED },
            { select: ['id'], take: 1 },
        );
    return factor !== undefined;
}

export function hasRole(
    { role }: Pick<StaffPerson, 'role'>,
    needed: Role,
): boolean {
    return role === Role.Owner || role === needed;
}

export async function requireRole(
    scope: MedusaContainer,
    person: StaffPerson,
    action: StaffAction,
    channel: Channel,
): Promise<StaffPerson> {
    if (!hasRole(person, STAFF_ACTIONS[action].role)) {
        await writeRefused(scope, actorOf(person), {
            action,
            channel,
            details: { problem: ProblemCode.NotAllowed },
            subject: null,
        });
        throwProblem(ProblemCode.NotAllowed, {});
    }
    return person;
}

async function isBeforePassword(
    scope: MedusaContainer,
    { auth_identity_id, iat = 0 }: AuthContext,
): Promise<boolean> {
    const ways = await scope
        .resolve(Modules.AUTH)
        .listProviderIdentities({ auth_identity_id });
    return ways.some(({ provider_metadata }) => {
        const { data } = PasswordMoment.safeParse(
            provider_metadata?.password_updated_at,
        );
        return data !== undefined && iat < Math.floor(data.getTime() / 1000);
    });
}

async function noteSignIn(
    scope: MedusaContainer,
    {
        iat,
        mfa_challenge_completed_at: secondStepAt,
    }: Pick<AuthContext, 'iat' | 'mfa_challenge_completed_at'>,
    { id, last_sign_in_at }: Member,
): Promise<void> {
    const signedInAt = new Date(secondStepAt ?? (iat ?? 0) * 1000);
    if (last_sign_in_at === null || new Date(last_sign_in_at) < signedInAt) {
        await scope
            .resolve<StaffService>(STAFF_MODULE)
            .updateStaffMembers({ id, last_sign_in_at: signedInAt });
    }
}

export function noteAdmitted(
    auth: AuthContext | undefined,
    person: StaffPerson,
): void {
    if (auth) {
        justAdmitted.set(auth, person);
    }
}

function takeAdmitted(auth: AuthContext | undefined): StaffPerson | undefined {
    const person = auth && justAdmitted.get(auth);
    if (person) {
        justAdmitted.delete(auth);
    }
    return person;
}

export async function requireStaffSettingUp(
    scope: MedusaContainer,
    auth: AuthContext | undefined,
): Promise<StaffPerson> {
    const admitted = takeAdmitted(auth);
    if (admitted) {
        return admitted;
    }
    if (
        auth?.actor_type !== STAFF_ACTOR ||
        !auth.actor_id ||
        !auth.auth_identity_id
    ) {
        throwUnauthorized();
    }
    const member = await findMember(scope, { user_id: auth.actor_id });
    if (!member || !isIssuedAfter(auth, member.sessions_valid_after)) {
        throwUnauthorized();
    }
    const [isSetUp, isOld] = await Promise.all([
        hasSecondStep(scope, auth.auth_identity_id),
        isBeforePassword(scope, auth),
    ]);
    if (isOld || (isSetUp && !auth.mfa_challenge_completed_at)) {
        throwUnauthorized();
    }
    await noteSignIn(scope, auth, member);
    return toStaffPerson(member, isSetUp);
}

export async function requireStaff(
    scope: MedusaContainer,
    auth: AuthContext | undefined,
    action?: StaffAction,
): Promise<StaffPerson> {
    const person = await requireStaffSettingUp(scope, auth);
    if (!person.secondStepDone) {
        throwProblem(ProblemCode.SecondStepNeeded, {});
    }
    return action === undefined
        ? person
        : requireRole(scope, person, action, Channel.Dashboard);
}
