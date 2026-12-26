import { defineJob } from '../lib/jobs/run-job.ts';
import {
    PUBLISH_JOB,
    publishPlanned,
} from '../workflows/catalogue/publish-planned.ts';

const publishPlannedJob = defineJob({
    name: PUBLISH_JOB,
    times: '*/15 * * * *',
    work: (scope) => publishPlanned(scope),
});

export default publishPlannedJob;

export const config = publishPlannedJob.config;
