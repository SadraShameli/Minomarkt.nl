import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { ReportView } from '@minomarkt/shared/shapes/report';
import { ProblemCode } from '@minomarkt/shared/problems';

import { throwProblem } from '../../../../lib/problem.ts';
import { ReportName } from '../../../../workflows/reports/asked-report.ts';
import { readAsked } from '../../../../workflows/reports/report-query.ts';
import { answerReport } from './answer.ts';

const SHOWN_HERE: readonly string[] = [
    ReportName.Figures,
    ReportName.Morning,
    ReportName.Evening,
];

export async function GET(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<ReportView>,
): Promise<void> {
    const asked = readAsked(request.query);
    if (!SHOWN_HERE.includes(asked.report)) {
        throwProblem(ProblemCode.NotFound, {});
    }
    await answerReport(request, response, asked);
}
