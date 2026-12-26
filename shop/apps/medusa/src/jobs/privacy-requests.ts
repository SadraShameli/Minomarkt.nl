import type { MedusaContainer } from '@medusajs/framework/types';

import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { tellForgottenReviews } from '../workflows/customers/tell-new-review.ts';

export async function findLostWork(scope: MedusaContainer): Promise<JobResult> {
    return { reviewsToldLate: await tellForgottenReviews(scope) };
}

const privacyRequests = defineJob({
    name: 'privacy-requests',
    times: '*/15 * * * *',
    work: findLostWork,
});

export default privacyRequests;

export const config = privacyRequests.config;
