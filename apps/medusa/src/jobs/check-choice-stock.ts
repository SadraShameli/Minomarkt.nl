import { defineJob } from '~/lib/jobs/run-job';
import { checkChoiceStock } from '~/workflows/catalogue/check-choice-stock';

const job = defineJob({
    name: 'check-choice-stock',
    times: '*/5 * * * *',
    work: async (scope) => ({ ...(await checkChoiceStock(scope)) }),
});

export default job;

export const config = job.config;
