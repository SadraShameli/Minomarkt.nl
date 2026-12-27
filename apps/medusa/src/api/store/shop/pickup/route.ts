import type { MedusaResponse } from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { PickupForCart } from '@minomarkt/shared/shapes/checkout';
import { z } from 'zod';

import {
    customerIdOf,
    languageOf,
    type VisitorRequest,
} from '~/api/store/shop/visitor';
import { throwProblem } from '~/lib/problem';
import { readPickupForCart } from '~/workflows/checkout/read-pickup-for-cart';
import { problemInLanguage } from '~/workflows/menu/problem-in-language';

const Question = z.object({ cart: Id });

export async function GET(
    request: VisitorRequest,
    response: MedusaResponse<PickupForCart>,
): Promise<void> {
    const question = Question.safeParse(request.query);
    if (!question.success) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const { problem, ...pickup } = await readPickupForCart(request.scope, {
        cartId: question.data.cart,
        customerId: customerIdOf(request),
    });
    response.set('cache-control', 'no-store').json({
        ...pickup,
        problem:
            problem === null
                ? null
                : await problemInLanguage(
                      request.scope,
                      languageOf(request),
                      problem,
                  ),
    });
}
