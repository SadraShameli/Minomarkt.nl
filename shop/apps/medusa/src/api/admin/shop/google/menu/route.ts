import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import type { GoogleMenu } from '../../../../../workflows/google/build-menu.ts';
import {
    menuRunText,
    MenuRunState,
} from '../../../../../workflows/google/menu-run.ts';
import { syncGoogleMenu } from '../../../../../workflows/google/sync-google-menu.ts';

export interface GoogleMenuAnswer {
    readonly menu: GoogleMenu | null;
    readonly text: string;
}

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<GoogleMenuAnswer>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.GoogleConnect);
    const { result: run } = await syncGoogleMenu(scope).run({
        input: { previewOnly: true },
    });
    response.set('cache-control', 'no-store').json({
        menu: run.state === MenuRunState.Preview ? run.menu : null,
        text: menuRunText(run),
    });
}
