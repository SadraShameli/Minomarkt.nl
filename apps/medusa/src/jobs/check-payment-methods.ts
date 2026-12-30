import { defineJob } from '~/lib/jobs/run-job';
import {
    CHECK_METHODS,
    checkPaymentMethods,
} from '~/workflows/payments/check-payment-methods';

const job = defineJob({
    name: CHECK_METHODS,
    times: '*/5 * * * *',
    work: checkPaymentMethods,
});

export default job;

export const config = job.config;
