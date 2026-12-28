import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';

import { answerFile } from '~/api/admin/shop/figures/answer';
import { ReportName } from '~/workflows/reports/asked-report';
import { readAsked } from '~/workflows/reports/report-query';

export async function GET(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const report =
        request.query.report === ReportName.TaxLines
            ? ReportName.TaxLines
            : ReportName.Tax;
    await answerFile(request, response, readAsked(request.query, { report }));
}
