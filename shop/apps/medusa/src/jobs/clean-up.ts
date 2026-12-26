import { defineJob } from '../lib/jobs/run-job.ts';
import { CLEAN_UP, cleanUp } from '../workflows/running/clean-up/index.ts';

const cleanUpJob = defineJob({
    name: CLEAN_UP,
    times: '04:00',
    work: cleanUp,
});

export default cleanUpJob;

export const config = cleanUpJob.config;
