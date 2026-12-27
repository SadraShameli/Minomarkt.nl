import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '~/modules/staff/access/require-staff';
import { speedFile } from '~/workflows/running/measure-speed';
import { readBody } from '~/workflows/settings/input';

export async function GET(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.SpeedMeasure);
    const name = readBody(Id, params.id);
    const file = await speedFile(name);
    response
        .set({
            'cache-control': 'no-store',
            'content-disposition': `attachment; filename="${name}.cpuprofile"`,
            'content-type': 'application/json; charset=utf-8',
        })
        .send(file);
}
