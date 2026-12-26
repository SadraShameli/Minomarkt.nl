import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { DashboardPage } from '@minomarkt/emails/lib/addresses';
import {
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import * as z from 'zod';

import { readEnvironment } from '../../../../../environment.ts';
import { CONNECTION_PARAMETER } from '../../../../../lib/google/permissions.ts';
import { requireSessionId } from '../../../../../lib/google/session-id.ts';
import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import { finishConnection } from '../../../../../workflows/google/finish-google-connection.ts';

const SETTINGS_PAGE = `/app${DashboardPage.Settings}/${SettingGroup.Google}`;

const Returned = z.object({
    code: z.string().min(1).max(2000).nullable().catch(null),
    state: z.string().max(200).catch(''),
});

export async function GET(
    { auth_context: auth, query, scope, session }: AuthenticatedMedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.GoogleConnect);
    const { code, state } = Returned.parse(query);
    const outcome = await finishConnection(scope, {
        code,
        person,
        sessionId: requireSessionId(session),
        state,
    });
    const page = new URL(SETTINGS_PAGE, readEnvironment().DASHBOARD_ADDRESS);
    page.searchParams.set(CONNECTION_PARAMETER, outcome);
    response
        .set('cache-control', 'no-store')
        .set('referrer-policy', 'no-referrer')
        .redirect(page.href);
}
