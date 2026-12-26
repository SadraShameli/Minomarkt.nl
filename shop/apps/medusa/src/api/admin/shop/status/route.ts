import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Role } from '@minomarkt/shared/values/people';

import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import {
    readFailedMessages,
    readStatus,
    type ShopHealth,
} from '../../../../modules/system/status/collect.ts';
import type { MessageForStaff } from '../../../../workflows/messages/message-overview.ts';

interface StatusForStaff {
    readonly failed: readonly MessageForStaff[];
    readonly status: ShopHealth | null;
}

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<StatusForStaff>,
): Promise<void> {
    const { role } = await requireStaff(scope, auth);
    const [failed, status] = await Promise.all([
        readFailedMessages(scope),
        role === Role.Owner ? readStatus(scope) : null,
    ]);
    response.json({ failed, status });
}
