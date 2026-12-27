import type { InviteDTO } from '@medusajs/framework/types';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';

export function inviteMailKey({
    expires_at: expiresAt,
    id,
}: Pick<InviteDTO, 'expires_at' | 'id'>): string {
    return `account:${MessageKind.StaffInvite}:${id}:${new Date(expiresAt).toISOString()}`;
}
