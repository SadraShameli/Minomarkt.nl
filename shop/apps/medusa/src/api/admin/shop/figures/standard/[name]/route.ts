import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { ReportView } from '@minomarkt/shared/shapes/report';

import { ReportName } from '~/workflows/reports/asked-report';
import { readAsked } from '~/workflows/reports/report-query';
import { answerReport } from '~/api/admin/shop/figures/answer';

export async function GET(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<ReportView>,
): Promise<void> {
    await answerReport(
        request,
        response,
        readAsked(request.query, {
            name: request.params.name,
            report: ReportName.Standard,
        }),
    );
}
