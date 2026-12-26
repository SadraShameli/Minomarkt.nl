import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';

export interface AskedCart {
    readonly cartId: Id;
    readonly customerId: Id | null;
}

const Owned = z.object({
    customer: z
        .object({ id: z.string(), has_account: z.boolean() })
        .nullish(),
});

export async function requireOwnCart(
    scope: MedusaContainer,
    { cartId, customerId }: AskedCart,
    fields: readonly string[] = [],
): Promise<unknown> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'cart',
            fields: ['id', 'customer.id', 'customer.has_account', ...fields],
            filters: { id: cartId },
        });
    const cart: unknown = data[0];
    if (cart === undefined) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const { customer } = Owned.parse(cart);
    return customer?.has_account && customer.id !== customerId
        ? throwProblem(ProblemCode.NotFound, {})
        : cart;
}
