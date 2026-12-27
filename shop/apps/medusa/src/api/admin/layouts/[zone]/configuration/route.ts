import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { HttpTypes } from '@medusajs/framework/types';

import { LAYOUTS } from '~/api/rules/index';
import { layoutFor } from '~/modules/staff/access/layouts';
import { requireStaffSettingUp } from '~/modules/staff/access/require-staff';

export async function GET(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<HttpTypes.AdminLayoutConfigurationResponse>,
): Promise<void> {
    const { role } = await requireStaffSettingUp(scope, auth);
    response.json(layoutFor(LAYOUTS, params.zone ?? '', role));
}
