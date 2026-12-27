import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { connectionState } from '~/lib/google/connection';
import type { GoogleConnectionState } from '~/lib/google/permissions';
import { requireSessionId } from '~/lib/google/session-id';
import { requireStaff } from '~/modules/staff/access/require-staff';
import {
    type GoogleConnectionStart,
    startGoogleConnection,
} from '~/workflows/google/start-google-connection';

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<GoogleConnectionState>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.GoogleConnect);
    response.json(await connectionState());
}

export async function POST(
    { auth_context: auth, scope, session }: AuthenticatedMedusaRequest,
    response: MedusaResponse<GoogleConnectionStart>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.GoogleConnect);
    const { result } = await startGoogleConnection(scope).run({
        input: { person, sessionId: requireSessionId(session) },
    });
    response.set('cache-control', 'no-store').json(result);
}
