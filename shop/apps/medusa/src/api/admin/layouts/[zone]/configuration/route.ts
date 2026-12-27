import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { HttpTypes } from '@medusajs/framework/types';

import { layoutFor } from '~/modules/staff/access/layouts';
import { requireStaffSettingUp } from '~/modules/staff/access/require-staff';
import { LAYOUTS } from '~/api/rules/index';

export async function GET(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<HttpTypes.AdminLayoutConfigurationResponse>,
): Promise<void> {
    const { role } = await requireStaffSettingUp(scope, auth);
    response.json(layoutFor(LAYOUTS, params.zone ?? '', role));
}
