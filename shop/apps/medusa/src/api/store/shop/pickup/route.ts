import type {
    AuthenticatedMedusaRequest,
    MedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { PickupForCart } from '@minomarkt/shared/shapes/checkout';
import { z } from 'zod';

import { throwProblem } from '../../../../lib/problem.ts';
import { requireCustomer } from '../../../../modules/people/access/require-customer.ts';
import { readPickupForCart } from '../../../../workflows/checkout/read-pickup-for-cart.ts';

type VisitorRequest = MedusaRequest &
    Partial<Pick<AuthenticatedMedusaRequest, 'auth_context'>>;

const Question = z.object({ cart: Id });

export async function GET(
    { auth_context, query, scope }: VisitorRequest,
    response: MedusaResponse<PickupForCart>,
): Promise<void> {
    const question = Question.safeParse(query);
    if (!question.success) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const customer = auth_context?.actor_id
        ? await requireCustomer(scope, auth_context)
        : null;
    response.set('cache-control', 'no-store').json(
        await readPickupForCart(scope, {
            cartId: question.data.cart,
            customerId: customer?.customerId ?? null,
        }),
    );
}
