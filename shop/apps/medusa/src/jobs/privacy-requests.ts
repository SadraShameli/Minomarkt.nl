import type { MedusaContainer } from '@medusajs/framework/types';

import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { runForgottenRequests } from '../workflows/customers/release-waiting-requests.ts';
import { tellForgottenReviews } from '../workflows/customers/tell-new-review.ts';

export async function findLostWork(scope: MedusaContainer): Promise<JobResult> {
    const reviewsToldLate = await tellForgottenReviews(scope);
    return { ...(await runForgottenRequests(scope)), reviewsToldLate };
}

const privacyRequests = defineJob({
    name: 'privacy-requests',
    times: '*/15 * * * *',
    work: findLostWork,
});

export default privacyRequests;

export const config = privacyRequests.config;
