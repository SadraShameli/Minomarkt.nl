import { defineJob } from '~/lib/jobs/run-job';
import { reconnectWaitingBots } from '~/telegram/setup';

const job = defineJob({
    name: 'telegram-waiting',
    times: '*/2 * * * *',
    work: async () => ({ reconnected: await reconnectWaitingBots() }),
});

export default job;

export const config = job.config;
