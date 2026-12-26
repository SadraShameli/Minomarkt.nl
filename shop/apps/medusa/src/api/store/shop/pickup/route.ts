import type { MedusaResponse } from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { PickupForCart } from '@minomarkt/shared/shapes/checkout';
import { z } from 'zod';

import { throwProblem } from '../../../../lib/problem.ts';
import { readPickupForCart } from '../../../../workflows/checkout/read-pickup-for-cart.ts';
import { readCustomerId, type VisitorRequest } from '../visitor.ts';

const Question = z.object({ cart: Id });

export async function GET(
    request: VisitorRequest,
    response: MedusaResponse<PickupForCart>,
): Promise<void> {
    const question = Question.safeParse(request.query);
    if (!question.success) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    response.set('cache-control', 'no-store').json(
        await readPickupForCart(request.scope, {
            cartId: question.data.cart,
            customerId: await readCustomerId(request),
        }),
    );
}
