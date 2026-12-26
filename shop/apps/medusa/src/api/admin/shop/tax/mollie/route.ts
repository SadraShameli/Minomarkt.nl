import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { ReportView } from '@minomarkt/shared/shapes/report';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import { compareWithMollie } from '../../../../../workflows/reports/read/mollie.ts';
import { OwnPeriod } from '../../../../../workflows/reports/read/period.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';

export async function GET(
    { auth_context: auth, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<ReportView>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.TaxDownload);
    response
        .set('cache-control', 'no-store, private')
        .json(await compareWithMollie(scope, readBody(OwnPeriod, query)));
}
