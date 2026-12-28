import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { transform } from '@medusajs/framework/workflows-sdk';
import { acquireLockStep, releaseLockStep } from '@medusajs/medusa/core-flows';
import { LimitName } from '@minomarkt/shared/limits';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { type Channel, Role } from '@minomarkt/shared/values/people';

import { countAttempt } from '~/api/limits/count';
import { throwProblem } from '~/lib/problem';
import { findMember } from '~/modules/staff/access/staff-person';
import { STAFF_MODULE } from '~/modules/staff/index';
import type { StaffMember } from '~/modules/staff/models/staff-member';
import { savedStateOfMember } from '~/modules/staff/overview';
import type { StaffService } from '~/modules/staff/service';
import { refuseOtherState } from '~/workflows/catalogue/state-of';
import { hasMonthRoom } from '~/workflows/messages/tell-mail-limit';

export interface StaffAct {
    readonly channel: Channel;
    readonly key: string;
    readonly person: StaffPerson;
}

export type Member = Pick<
    InferTypeOf<typeof StaffMember>,
    | 'accounts'
    | 'asked_email'
    | 'email'
    | 'id'
    | 'name'
    | 'on'
    | 'removed_at'
    | 'role'
    | 'sessions_valid_after'
    | 'user_id'
>;

export function staffOf(scope: MedusaContainer): StaffService {
    return scope.resolve<StaffService>(STAFF_MODULE);
}

export async function requireMember(
    scope: MedusaContainer,
    id: string,
): Promise<Member> {
    const [member] = await staffOf(scope).listStaffMembers(
        { id, removed_at: null },
        { relations: ['accounts'], take: 1 },
    );
    return member ?? throwProblem(ProblemCode.NotFound, {});
}

export function requireSeenMember(member: Member, seen: string | null): void {
    if (seen !== null) {
        refuseOtherState(savedStateOfMember(member), seen);
    }
}

export async function refuseUsedEmail(
    scope: MedusaContainer,
    email: string,
): Promise<void> {
    const [members, users] = await Promise.all([
        staffOf(scope).listStaffMembers(
            { email, removed_at: null },
            { select: ['id'], take: 1 },
        ),
        scope
            .resolve(Modules.USER)
            .listUsers({ email }, { select: ['id'], take: 1 }),
    ]);
    if (members.length > 0 || users.length > 0) {
        throwProblem(ProblemCode.AddressInUse, {});
    }
}

export async function refuseUsedNumbers(
    scope: MedusaContainer,
    numbers: readonly string[],
    ownId: string | null,
): Promise<void> {
    if (numbers.length === 0) {
        return;
    }
    const accounts = await staffOf(scope).listStaffAccounts(
        { telegram_user_id: [...numbers] },
        { relations: ['staff_member'] },
    );
    const others = new Map(
        accounts
            .filter(({ staff_member }) => staff_member.id !== ownId)
            .map(({ staff_member: { id, name } }) => [id, { id, name }]),
    );
    if (others.size > 0) {
        throwProblem(ProblemCode.StillUsed, { by: [...others.values()] });
    }
}

export async function refuseLosingLastOwner(
    scope: MedusaContainer,
    { id, on, role }: Pick<Member, 'id' | 'on' | 'role'>,
): Promise<void> {
    if (role !== Role.Owner || !on) {
        return;
    }
    const others = await staffOf(scope).listStaffMembers(
        {
            id: { $ne: id },
            on: true,
            removed_at: null,
            role: Role.Owner,
            user_id: { $ne: null },
        },
        { select: ['id'], take: 1 },
    );
    if (others.length === 0) {
        throwProblem(ProblemCode.NotPossibleNow, {
            at: null,
            person: null,
            state: null,
        });
    }
}

export function refuseOneself(person: StaffPerson, staffId: string): void {
    if (person.id === staffId) {
        throwProblem(ProblemCode.NotAllowed, {});
    }
}

export function firstNameOf(name: string): string {
    return name.trim().split(/\s/, 1).join('');
}

const STAFF = 'staff';
const WAIT_SECONDS = 30;
const HOLD_SECONDS = 120;

export function withStaffLock<Result>(steps: () => Result): Result {
    const ownerId = transform({}, () => crypto.randomUUID());
    acquireLockStep({
        key: STAFF,
        ownerId,
        timeout: WAIT_SECONDS,
        ttl: HOLD_SECONDS,
    }).config({ name: 'acquire-staff-lock' });
    const result = steps();
    releaseLockStep({ key: STAFF, ownerId }).config({
        name: 'release-staff-lock',
    });
    return result;
}

export async function maySendPasswordLink(
    scope: MedusaContainer,
    userId: string,
): Promise<boolean> {
    const member = await findMember(scope, { user_id: userId });
    if (
        member === null ||
        !(await hasMonthRoom(scope, MessageKind.StaffPasswordReset))
    ) {
        return false;
    }
    const { allowed } = await countAttempt(
        LimitName.StaffPasswordMail,
        member.id,
    );
    return allowed;
}
