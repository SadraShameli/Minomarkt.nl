import { defineJob } from '../lib/jobs/run-job.ts';
import { runForgottenRequests } from '../workflows/customers/run-privacy-requests.ts';

const privacyRequests = defineJob({
    name: 'privacy-requests',
    times: '*/15 * * * *',
    work: runForgottenRequests,
});

export default privacyRequests;

export const config = privacyRequests.config;
