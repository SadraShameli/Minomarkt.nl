import { defineJob } from '~/lib/jobs/run-job';
import { returnAvailability } from '~/workflows/catalogue/return-availability';

const returnAvailabilityJob = defineJob({
    name: 'return-availability',
    times: '*/15 * * * *',
    work: (scope) => returnAvailability(scope),
});

export default returnAvailabilityJob;

export const config = returnAvailabilityJob.config;
