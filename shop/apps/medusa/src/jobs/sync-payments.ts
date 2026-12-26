import { defineJob } from '../lib/jobs/run-job.ts';
import {
    SYNC_PAYMENTS,
    syncPayments,
} from '../workflows/payments/sync-payments.ts';

const job = defineJob({
    name: SYNC_PAYMENTS,
    times: '*/5 * * * *',
    work: syncPayments,
});

export default job;

export const config = job.config;
