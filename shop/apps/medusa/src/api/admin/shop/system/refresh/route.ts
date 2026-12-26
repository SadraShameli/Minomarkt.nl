import { randomUUID } from 'node:crypto';

import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import {
    type RefreshAnswer,
    refreshSite,
} from '../../../../../workflows/system/refresh-site.ts';
import { isConfirmed } from '../is-confirmed.ts';

const LINES = [
    'De site leest daarna alles opnieuw. Bezoekers merken alleen dat de eerste pagina’s iets trager zijn.',
];

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<RefreshAnswer>,
): Promise<void> {
    const action = StaffAction.SystemRefresh;
    const person = await requireStaff(scope, auth, action);
    if (!(await isConfirmed({ action, body, lines: LINES, person, scope }))) {
        return;
    }
    const { result } = await refreshSite(scope).run({
        input: { channel: Channel.Dashboard, key: randomUUID(), person },
    });
    response.json(result);
}
