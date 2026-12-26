import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import {
    LONGEST_EMAIL,
    LONGEST_NAME,
} from '@minomarkt/shared/shapes/basics';
import { type StaffPerson, TelegramNumber } from '@minomarkt/shared/shapes/staff';
import { type Channel, Role } from '@minomarkt/shared/values/people';
import * as z from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import { STAFF_MODULE } from '../../modules/staff/index.ts';
import type { StaffMember } from '../../modules/staff/models/staff-member.ts';
import type { StaffService } from '../../modules/staff/service.ts';

export const NewStaff = z.strictObject({
    email: z.string().trim().toLowerCase().pipe(z.email().max(LONGEST_EMAIL)),
    name: z.string().trim().min(1).max(LONGEST_NAME),
    role: z.enum(Role),
    telegramNumbers: z
        .array(TelegramNumber)
        .refine((numbers) => new Set(numbers).size === numbers.length)
        .default([]),
});

export type NewStaff = z.infer<typeof NewStaff>;

export const StaffChanges = z
    .strictObject({
        ...NewStaff.shape,
        on: z.boolean(),
        telegramNumbers: NewStaff.shape.telegramNumbers.unwrap(),
    })
    .partial();

export type StaffChanges = z.infer<typeof StaffChanges>;

export interface StaffAct {
    readonly channel: Channel;
    readonly key: string;
    readonly person: StaffPerson;
}

export type Member = Pick<
    InferTypeOf<typeof StaffMember>,
    | 'accounts'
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
    if (accounts.some(({ staff_member }) => staff_member.id !== ownId)) {
        throwProblem(ProblemCode.DetailsMissing, {
            fields: [{ fault: DetailFault.Invalid, field: 'telegramNumbers' }],
        });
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
