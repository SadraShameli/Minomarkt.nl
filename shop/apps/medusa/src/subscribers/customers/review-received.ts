import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '../../lib/listen.ts';
import { tellNewReview } from '../../workflows/customers/tell-new-review.ts';

const listener = listen(
    ShopEvent.ReviewReceived,
    'customers/review-received',
    async ({ content: { reviewId }, scope }) => {
        await tellNewReview(scope, reviewId);
    },
    { foundBy: FinderJob.PrivacyRequests },
);

export default listener;

export const config = listener.config;
