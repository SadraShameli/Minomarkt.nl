import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';

import { answerJobWork } from '~/api/answer-job-work';
import { JobWork } from '~/workflows/printing/handle-print-job';

export async function POST(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ readonly id: string }>,
): Promise<void> {
    response.json(await answerJobWork(request, JobWork.Release));
}
