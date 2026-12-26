import { defineJob } from '../lib/jobs/run-job.ts';
import { publishPlanned } from '../workflows/catalogue/publish-planned.ts';

const publishPlannedJob = defineJob({
    name: 'publish-planned',
    times: '*/15 * * * *',
    work: (scope) => publishPlanned(scope),
});

export default publishPlannedJob;

export const config = publishPlannedJob.config;
