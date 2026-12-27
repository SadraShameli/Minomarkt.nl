import { defineJob } from '../lib/jobs/run-job.ts';
import { countSalesRank } from '../workflows/search/count-sales-rank.ts';

const bestSellers = defineJob({
    name: 'best-sellers',
    times: '04:00',
    work: async (scope) => (await countSalesRank(scope).run()).result,
});

export default bestSellers;

export const config = bestSellers.config;
