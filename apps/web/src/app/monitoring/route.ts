import { takeReports } from '@minomarkt/observability/tunnel';

import { readCustomerId } from '~/server/shop';

export const POST = takeReports({
    hasRecordings: true,
    visitorOf: readCustomerId,
});
