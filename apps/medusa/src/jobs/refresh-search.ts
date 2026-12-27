import algolia, { FULL_REBUILD } from '../integrations/algolia.ts';
import { defineJob } from '../lib/jobs/run-job.ts';
import { sendOutsideCopy, SendResult } from '../lib/outside-copy.ts';

const refreshSearchLists = defineJob({
    name: 'refresh-search',
    times: '05:00',
    work: async (scope) => {
        const outcome = await sendOutsideCopy(scope, algolia, FULL_REBUILD);
        if (outcome !== SendResult.Done) {
            throw new Error('Not every search list was rebuilt.');
        }
    },
});

export default refreshSearchLists;

export const config = refreshSearchLists.config;
