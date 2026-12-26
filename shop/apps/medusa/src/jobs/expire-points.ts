import { defineJob } from '../lib/jobs/run-job.ts';
import { expireAllPoints } from '../workflows/customers/expire-points.ts';

const expirePointsJob = defineJob({
    name: 'expire-points',
    times: '0 3 * * *',
    work: async (scope) => ({ ...(await expireAllPoints(scope)) }),
});

export default expirePointsJob;

export const config = expirePointsJob.config;
