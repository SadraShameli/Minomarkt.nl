import { defineJob } from '~/lib/jobs/run-job';
import { CLEAN_UP, cleanUp } from '~/workflows/running/clean-up/index';

const cleanUpJob = defineJob({
    name: CLEAN_UP,
    times: '04:00',
    work: cleanUp,
});

export default cleanUpJob;

export const config = cleanUpJob.config;
