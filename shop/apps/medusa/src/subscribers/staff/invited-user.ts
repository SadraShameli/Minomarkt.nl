import { UserWorkflowEvents } from '@medusajs/framework/utils';
import { z } from 'zod';

import { FinderJob, listen } from '../../lib/listen.ts';
import { linkInvitedStaff } from '../../workflows/staff/link-invited-staff.ts';

const CreatedUser = z.object({ id: z.string().min(1) });

const listener = listen(
    UserWorkflowEvents.CREATED,
    'staff/invited-user',
    async ({ content, scope }) => {
        const { id } = CreatedUser.parse(content);
        await linkInvitedStaff(scope).run({ input: { userId: id } });
    },
    { foundBy: FinderJob.Invitations },
);

export default listener;

export const config = listener.config;
