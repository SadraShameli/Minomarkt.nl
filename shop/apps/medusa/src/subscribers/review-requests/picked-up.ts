import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '../../lib/listen.ts';
import { planReviewRequest } from '../../workflows/review-requests/plan-review-request.ts';

const listener = listen(
    ShopEvent.OrderPickedUp,
    'review-requests/picked-up',
    async ({ content, scope }) => {
        await planReviewRequest(scope).run({ input: content });
    },
    { foundBy: FinderJob.ReviewRequests },
);

export default listener;

export const config = listener.config;
