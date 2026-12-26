import type {
    FilterableAuthIdentityProps,
    MedusaContainer,
} from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import type { Role } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { findMember } from '../../modules/staff/access/staff-person.ts';

const StaffIdentity = z.object({
    app_metadata: z.object({ user_id: z.string().min(1) }),
});

export interface FoundStaff {
    readonly email: string;
    readonly firstName: string;
    readonly id: string;
    readonly name: string;
    readonly role: Role;
    readonly userId: string;
}

export async function findStaff(
    scope: MedusaContainer,
    identity: FilterableAuthIdentityProps,
): Promise<FoundStaff | null> {
    const [found] = await scope
        .resolve(Modules.AUTH)
        .listAuthIdentities(identity, { take: 1 });
    const staffIdentity = StaffIdentity.safeParse(found);
    if (!staffIdentity.success) {
        return null;
    }
    const userId = staffIdentity.data.app_metadata.user_id;
    const member = await findMember(scope, { user_id: userId });
    if (member === null) {
        return null;
    }
    const { email, id, name, role } = member;
    return {
        email,
        firstName: name.trim().split(/\s/, 1).join(''),
        id,
        name,
        role,
        userId,
    };
}
