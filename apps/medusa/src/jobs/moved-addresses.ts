import { defineJob } from '~/lib/jobs/run-job';
import { reportEveryMove } from '~/workflows/addresses/report-moved';

const movedAddresses = defineJob({
    name: 'moved-addresses',
    times: '45 * * * *',
    work: reportEveryMove,
});

export default movedAddresses;

export const config = movedAddresses.config;
