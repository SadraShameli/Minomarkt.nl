'use server';

import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { ActionInput } from '@minomarkt/shared/shapes/answers';
import { CartDetails } from '@minomarkt/shared/shapes/cart';
import type * as z from 'zod';

import type { CartAnswer } from '~/features/cart/cart-answer';
import { changeCart } from '~/features/cart/server/cart-calls';
import { setDetails } from '~/server/shop';

const SavedDetails = ActionInput.extend({ details: CartDetails });
type SavedDetails = z.infer<typeof SavedDetails>;

export async function saveDetails(sent: SavedDetails): Promise<CartAnswer> {
    const input = SavedDetails.safeParse(sent);
    return input.success
        ? changeCart({
              key: input.data.key,
              send: (cartId) => setDetails(cartId, input.data),
          })
        : {
              kept: undefined,
              problem: {
                  code: ProblemCode.DetailsMissing,
                  values: {
                      fields: [
                          { fault: DetailFault.Invalid, field: 'details' },
                      ],
                  },
              },
          };
}
