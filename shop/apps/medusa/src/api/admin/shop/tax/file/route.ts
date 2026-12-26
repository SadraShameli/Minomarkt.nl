import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';

import { ReportName } from '../../../../../workflows/reports/asked-report.ts';
import { readAsked } from '../../../../../workflows/reports/report-query.ts';
import { answerFile } from '../../figures/answer.ts';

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
