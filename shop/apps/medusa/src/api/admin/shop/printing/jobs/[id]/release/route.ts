import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';

import { JobWork } from '../../../../../../../workflows/printing/handle-print-job.ts';
import { answerJobWork } from '../../../../../../answer-job-work.ts';

export async function POST(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ readonly id: string }>,
): Promise<void> {
    response.json(await answerJobWork(request, JobWork.Release));
}
