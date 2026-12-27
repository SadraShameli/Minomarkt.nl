import { defineJob } from '../lib/jobs/run-job.ts';
import { reportEveryMove } from '../workflows/addresses/report-moved.ts';

const movedAddresses = defineJob({
    name: 'moved-addresses',
    times: '45 * * * *',
    work: reportEveryMove,
});

export default movedAddresses;

export const config = movedAddresses.config;
