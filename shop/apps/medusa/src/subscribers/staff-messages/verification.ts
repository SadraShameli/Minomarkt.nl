import { createHash } from 'node:crypto';

import { AuthWorkflowEvents } from '@medusajs/framework/utils';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { z } from 'zod';

import { listen } from '../../lib/listen.ts';
import { findStaff } from '../../workflows/staff-messages/find-staff.ts';
import { queueStaffMessage } from '../../workflows/staff-messages/queue-staff-message.ts';

const EMAIL_ENTITY = 'email';

const AskedVerification = z.object({
    auth_identity_id: z.string().min(1),
    code: z.string().min(1).nullish(),
    entity_id: z.string(),
    entity_type: z.string(),
    expires_at: z.coerce.date().nullish(),
});

const listener = listen(
    AuthWorkflowEvents.VERIFICATION_REQUESTED,
    'staff-messages/verification',
    async ({ content, scope }) => {
        const asked = AskedVerification.parse(content);
        const { code, expires_at: expiresAt } = asked;
        if (asked.entity_type !== EMAIL_ENTITY || !code || !expiresAt) {
            return;
        }
        const staff = await findStaff(scope, { id: [asked.auth_identity_id] });
        if (staff === null) {
            return;
        }
        const request = createHash('sha256').update(code).digest('hex');
        await queueStaffMessage(scope).run({
            input: {
                key: `account:${MessageKind.StaffEmailConfirm}:${request}`,
                kind: MessageKind.StaffEmailConfirm,
                subject: { id: staff.id, type: 'staff_member' },
                to: { email: asked.entity_id },
                values: {
                    address: `/verify?${new URLSearchParams({ code })}`,
                    expiresAt: expiresAt.toISOString(),
                },
            },
        });
    },
    { foundBy: { none: 'the person sees no mail and asks again' } },
);

export default listener;

export const config = listener.config;
