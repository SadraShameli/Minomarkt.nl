import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Id } from '@minomarkt/shared/shapes/basics';

import { throwProblem } from '../../lib/problem.ts';

export interface AskedCart {
    readonly cartId: Id;
    readonly customerId: Id | null;
}

export async function requireOwnCart(
    scope: MedusaContainer,
    { cartId, customerId }: AskedCart,
): Promise<void> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'cart',
            fields: ['id', 'customer.id', 'customer.has_account'],
            filters: { id: cartId },
        });
    const cart = data[0];
    const isOfAnother =
        cart?.customer?.has_account === true && cart.customer.id !== customerId;
    if (cart === undefined || isOfAnother) {
        throwProblem(ProblemCode.NotFound, {});
    }
}
