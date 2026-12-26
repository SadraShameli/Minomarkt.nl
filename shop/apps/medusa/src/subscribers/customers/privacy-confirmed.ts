import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '../../lib/listen.ts';
import { requirePrivacyRequest } from '../../workflows/customers/export-person.ts';
import { runRequest } from '../../workflows/customers/release-waiting-requests.ts';

const listener = listen(
    ShopEvent.PrivacyConfirmed,
    'customers/privacy-confirmed',
    async ({ content: { requestId }, scope }) => {
        await runRequest(scope, await requirePrivacyRequest(scope, requestId));
    },
    { foundBy: FinderJob.PrivacyRequests },
);

export default listener;

export const config = listener.config;
