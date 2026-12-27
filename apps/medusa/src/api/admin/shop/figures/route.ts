import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ReportView } from '@minomarkt/shared/shapes/report';

import { throwProblem } from '~/lib/problem';
import { ReportName } from '~/workflows/reports/asked-report';
import { readAsked } from '~/workflows/reports/report-query';

import { answerReport } from './answer.ts';

const SHOWN_HERE: ReadonlySet<string> = new Set([
    ReportName.Figures,
    ReportName.Morning,
    ReportName.Evening,
]);

export async function GET(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<ReportView>,
): Promise<void> {
    const asked = readAsked(request.query);
    if (!SHOWN_HERE.has(asked.report)) {
        throwProblem(ProblemCode.NotFound, {});
    }
    await answerReport(request, response, asked);
}
