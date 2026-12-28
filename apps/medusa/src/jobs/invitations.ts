import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';

import { doEachTogether } from '~/lib/do-each';
import { defineJob, type JobResult } from '~/lib/jobs/run-job';
import { linkInvitedStaff } from '~/workflows/staff/link-invited-staff';
import { staffOf } from '~/workflows/staff/staff-rules';

export async function linkLostInvitations(
    scope: MedusaContainer,
): Promise<JobResult> {
    const waiting = await staffOf(scope).listStaffMembers(
        { removed_at: null, user_id: null },
        { select: ['email'], take: null },
    );
    if (waiting.length === 0) {
        return { linked: 0 };
    }
    const users = await scope
        .resolve(Modules.USER)
        .listUsers(
            { email: waiting.map(({ email }) => email) },
            { select: ['id'], take: waiting.length },
        );
    let linked = 0;
    await doEachTogether(users, async ({ id }) => {
        const { result } = await linkInvitedStaff(scope).run({
            input: { userId: id },
        });
        linked += result.staffId === null ? 0 : 1;
    });
    return { linked };
}

const invitations = defineJob({
    name: 'invitations',
    times: '*/15 * * * *',
    work: linkLostInvitations,
});

export default invitations;

export const config = invitations.config;
