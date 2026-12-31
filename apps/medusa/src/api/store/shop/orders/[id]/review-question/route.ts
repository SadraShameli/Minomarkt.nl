import type { MedusaResponse } from '@medusajs/framework/http';
import type { ReviewQuestion } from '@minomarkt/shared/shapes/checkout';

import { askedOrderOf, type VisitorRequest } from '~/api/store/shop/visitor';
import { askReviewQuestion } from '~/workflows/checkout/ask-review-question';
import { findAskedOrder } from '~/workflows/checkout/read-order-view';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<ReviewQuestion>,
): Promise<void> {
    const { scope } = request;
    const { orderId } = await findAskedOrder(scope, askedOrderOf(request));
    const { result } = await askReviewQuestion(scope).run({
        input: { orderId },
    });
    response.set('cache-control', 'no-store').json(result);
}
