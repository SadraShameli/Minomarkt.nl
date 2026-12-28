import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';

import { STAFF_MODULE } from '~/modules/staff/index';
import type { StaffMember } from '~/modules/staff/models/staff-member';
import type { StaffService } from '~/modules/staff/service';

export type Member = Pick<
    InferTypeOf<typeof StaffMember>,
    | 'accounts'
    | 'email'
    | 'id'
    | 'last_sign_in_at'
    | 'name'
    | 'role'
    | 'sessions_valid_after'
    | 'user_id'
>;

async function userExists(
    scope: MedusaContainer,
    userId: string,
): Promise<boolean> {
    const [user] = await scope
        .resolve(Modules.USER)
        .listUsers({ id: userId }, { select: ['id'], take: 1 });
    return user !== undefined;
}

export async function findMember(
    scope: MedusaContainer,
    who: { readonly id: string } | { readonly user_id: string },
): Promise<Member | null> {
    const [member] = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listStaffMembers(
            { ...who, on: true, removed_at: null },
            { relations: ['accounts'], take: 1 },
        );
    if (!member) {
        return null;
    }
    const isThere =
        member.user_id === null || (await userExists(scope, member.user_id));
    return isThere ? member : null;
}

export function toStaffPerson(
    { accounts, email, id, name, role, user_id }: Member,
    secondStepDone: boolean,
): StaffPerson {
    return {
        email,
        id,
        name,
        role,
        secondStepDone,
        telegramNumbers: accounts.map(
            ({ telegram_user_id }) => telegram_user_id,
        ),
        userId: user_id,
    };
}
