import type { AuthenticatedMedusaRequest } from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { requireStaff } from '../modules/staff/access/require-staff.ts';
import {
    handleJob,
    type JobQuestion,
} from '../workflows/printing/handle-print-job.ts';
import { readBody } from '../workflows/settings/input.ts';

const JobBody = z.object({
    confirmation: z.string().min(1).max(200).optional(),
});

export async function answerJobWork(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    work: JobQuestion['work'],
): Promise<{ readonly id: string }> {
    const person = await requireStaff(scope, auth, StaffAction.PrintJob);
    const { confirmation } = readBody(JobBody, body ?? {});
    return handleJob(scope, {
        confirmation,
        jobId: readBody(Id, params.id),
        person,
        work,
    });
}
