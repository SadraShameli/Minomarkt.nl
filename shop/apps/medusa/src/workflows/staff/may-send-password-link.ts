import type { MedusaContainer } from '@medusajs/framework/types';
import { LimitName } from '@minomarkt/shared/limits';

import { countAttempt } from '../../api/limits/count.ts';
import { findMember } from '../../modules/staff/access/staff-person.ts';

export async function maySendPasswordLink(
    scope: MedusaContainer,
    userId: string,
): Promise<boolean> {
    const member = await findMember(scope, { user_id: userId });
    if (member === null) {
        return false;
    }
    const { allowed } = await countAttempt(
        LimitName.StaffPasswordMail,
        member.id,
    );
    return allowed;
}
