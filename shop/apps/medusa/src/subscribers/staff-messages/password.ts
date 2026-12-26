import { AuthWorkflowEvents } from '@medusajs/framework/utils';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { z } from 'zod';

import { listen } from '../../lib/listen.ts';
import { findStaff } from '../../workflows/staff-messages/find-staff.ts';
import { queueStaffMessage } from '../../workflows/staff-messages/queue-staff-message.ts';

const STAFF_ACTOR = 'user';

const AskedPassword = z.object({
    actor_type: z.string(),
    entity_id: z.string(),
    token: z.string(),
});

const TokenContent = z.object({
    exp: z.number(),
    jti: z.string().min(1),
    provider: z.string(),
});

function readToken(token: string): z.infer<typeof TokenContent> {
    const [, content = ''] = token.split('.');
    return TokenContent.parse(
        JSON.parse(Buffer.from(content, 'base64url').toString()),
    );
}

const listener = listen(
    AuthWorkflowEvents.PASSWORD_RESET,
    'staff-messages/password',
    async ({ content, scope }) => {
        const asked = AskedPassword.parse(content);
        if (asked.actor_type !== STAFF_ACTOR) {
            return;
        }
        const { exp, jti, provider } = readToken(asked.token);
        const staff = await findStaff(scope, {
            provider_identities: { entity_id: asked.entity_id, provider },
        });
        if (staff === null) {
            return;
        }
        const { maySendPasswordLink } = await import(
            '../../workflows/staff/may-send-password-link.ts'
        );
        if (!(await maySendPasswordLink(scope, staff.userId))) {
            return;
        }
        await queueStaffMessage(scope).run({
            input: {
                key: `account:${MessageKind.StaffPasswordReset}:${jti}`,
                kind: MessageKind.StaffPasswordReset,
                subject: { id: staff.id, type: 'staff_member' },
                to: { email: staff.email },
                values: {
                    address: `/reset-password?${new URLSearchParams({ token: asked.token })}`,
                    expiresAt: new Date(exp * 1000).toISOString(),
                    firstName: staff.firstName,
                },
            },
        });
    },
    { foundBy: { none: 'the person sees no mail and asks again' } },
);

export default listener;

export const config = listener.config;
