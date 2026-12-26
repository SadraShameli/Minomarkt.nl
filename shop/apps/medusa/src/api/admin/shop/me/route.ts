import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';

import { requireStaffSettingUp } from '../../../../modules/staff/access/require-staff.ts';

export async function GET(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<StaffPerson>,
): Promise<void> {
    response.json(
        await requireStaffSettingUp(request.scope, request.auth_context),
    );
}
