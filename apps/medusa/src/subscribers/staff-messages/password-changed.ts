import type { MedusaContainer } from '@medusajs/framework/types';
import { AuthEvents, Modules } from '@medusajs/framework/utils';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { ActorKind, Role } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { listen } from '~/lib/listen';
import { raiseAlertAlone } from '~/workflows/messages/raise-alert';
import { findStaff } from '~/workflows/staff-messages/find-staff';

const ChangedPassword = z.object({
    auth_identity_id: z.string().min(1),
    provider: z.string(),
});

const StoredWay = z.object({ updated_at: z.coerce.date() });

async function readChangedAt(
    scope: MedusaContainer,
    { auth_identity_id, provider }: z.infer<typeof ChangedPassword>,
): Promise<string> {
    const [way] = await scope
        .resolve(Modules.AUTH)
        .listProviderIdentities({ auth_identity_id, provider }, { take: 1 });
    return StoredWay.parse(way).updated_at.toISOString();
}

const listener = listen(
    AuthEvents.CREDENTIALS_UPDATED,
    'staff-messages/password-changed',
    async ({ content, scope }) => {
        const changed = ChangedPassword.parse(content);
        const staff = await findStaff(scope, {
            id: [changed.auth_identity_id],
        });
        if (staff === null || staff.role === Role.Owner) {
            return;
        }
        const changedAt = await readChangedAt(scope, changed);
        await raiseAlertAlone(scope).run({
            input: {
                kind: AlertKind.PasswordChanged,
                subject: {
                    event: String(Date.parse(changedAt)),
                    id: staff.id,
                    type: 'staff_member',
                },
                values: {
                    account: ActorKind.Staff,
                    accountId: staff.id,
                    changedAt,
                    email: staff.email,
                    name: staff.name,
                },
            },
        });
    },
    {
        foundBy: {
            none: 'the password is changed; only the notice is missing',
        },
    },
);

export default listener;

export const config = listener.config;
