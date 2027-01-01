import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';

export interface AskedCart {
    readonly cartId: Id;
    readonly customerId: Id | null;
}

const Owned = z.object({
    customer: z.object({ id: z.string(), has_account: z.boolean() }).nullish(),
});

export function requireOwner(
    accountId: Id | null,
    customerId: Id | null,
): void {
    if (accountId !== null && accountId !== customerId) {
        throwProblem(ProblemCode.NotFound, {});
    }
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
    const cart: unknown = data[0];
    if (cart === undefined) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const { customer } = Owned.parse(cart);
    requireOwner(customer?.has_account ? customer.id : null, customerId);
}
