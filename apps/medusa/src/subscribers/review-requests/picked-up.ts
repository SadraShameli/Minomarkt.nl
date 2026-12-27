import { ShopEvent } from '@minomarkt/shared/events';

import { listen } from '~/lib/listen';
import { planReviewRequest } from '~/workflows/review-requests/plan-review-request';

const listener = listen(
    ShopEvent.OrderPickedUp,
    'review-requests/picked-up',
    async ({ content, scope }) => {
        await planReviewRequest(scope).run({ input: content });
    },
);

export default listener;

export const config = listener.config;
