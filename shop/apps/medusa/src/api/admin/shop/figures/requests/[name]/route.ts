import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { ReportView } from '@minomarkt/shared/shapes/report';

import {
    readAsked,
    readRequested,
} from '~/workflows/reports/report-query';
import { answerReport } from '~/api/admin/shop/figures/answer';

export async function GET(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<ReportView>,
): Promise<void> {
    await answerReport(
        request,
        response,
        readAsked(request.query, {
            report: readRequested(request.params.name),
        }),
    );
}
