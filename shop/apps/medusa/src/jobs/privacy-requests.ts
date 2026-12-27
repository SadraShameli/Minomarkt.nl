import type { MedusaContainer } from '@medusajs/framework/types';

import { doTogether } from '../lib/do-each.ts';
import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { runForgottenRequests } from '../workflows/customers/release-waiting-requests.ts';
import { tellForgottenReviews } from '../workflows/customers/tell-new-review.ts';

export function findLostWork(scope: MedusaContainer): Promise<JobResult> {
    return doTogether({
        requests: () => runForgottenRequests(scope),
        reviewsToldLate: () => tellForgottenReviews(scope),
    });
}

const privacyRequests = defineJob({
    name: 'privacy-requests',
    times: '*/15 * * * *',
    work: findLostWork,
});

export default privacyRequests;

export const config = privacyRequests.config;
