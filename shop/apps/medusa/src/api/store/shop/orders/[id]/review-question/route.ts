import type { MedusaResponse } from '@medusajs/framework/http';
import type { ReviewQuestion } from '@minomarkt/shared/shapes/checkout';

import { askReviewQuestion } from '../../../../../../workflows/checkout/ask-review-question.ts';
import { findAskedOrder } from '../../../../../../workflows/checkout/read-order-view.ts';
import { askedOrderOf, type VisitorRequest } from '../../../visitor.ts';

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
