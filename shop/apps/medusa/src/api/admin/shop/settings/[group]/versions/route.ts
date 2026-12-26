import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../../modules/staff/access/require-staff.ts';
import { readGroup } from '../../../../../../workflows/settings/input.ts';
import {
    type OwnerSettingVersion,
    readSettingVersions,
} from '../../../../../../workflows/settings/read/owner-settings.ts';

export async function GET(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ versions: OwnerSettingVersion[] }>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.SettingsChange);
    response.json({
        versions: await readSettingVersions(scope, readGroup(params.group)),
    });
}
