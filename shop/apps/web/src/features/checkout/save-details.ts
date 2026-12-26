'use server';

import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { ActionInput, type Refusal } from '@minomarkt/shared/shapes/answers';
import { CartDetails, type CartView } from '@minomarkt/shared/shapes/cart';
import type * as z from 'zod';

import { readCartId } from '~/features/cart/server/cart-cookie';
import { setDetails } from '~/server/shop';

const SavedDetails = ActionInput.extend({ details: CartDetails });
type SavedDetails = z.infer<typeof SavedDetails>;

export async function saveDetails(
    sent: SavedDetails,
): Promise<CartView | Refusal> {
    const input = SavedDetails.safeParse(sent);
    if (!input.success) {
        return {
            code: ProblemCode.DetailsMissing,
            values: {
                fields: [{ fault: DetailFault.Invalid, field: 'details' }],
            },
        };
    }
    const cartId = await readCartId();
    return cartId === null
        ? { code: ProblemCode.CartEmpty, values: {} }
        : setDetails(cartId, input.data);
}
