import type { MedusaResponse } from '@medusajs/framework/http';
import type { ReviewQuestion } from '@minomarkt/shared/shapes/checkout';

import { askReviewQuestion } from '~/workflows/checkout/ask-review-question';
import { findAskedOrder } from '~/workflows/checkout/read-order-view';
import { askedOrderOf, type VisitorRequest } from '~/api/store/shop/visitor';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<ReviewQuestion>,
): Promise<void> {
    const { scope } = request;
    const orderId = await findAskedOrder(scope, askedOrderOf(request));
    const { result } = await askReviewQuestion(scope).run({
        input: { orderId },
    });
    response.set('cache-control', 'no-store').json(result);
}
