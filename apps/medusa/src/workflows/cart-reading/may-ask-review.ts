import type { MedusaContainer } from '@medusajs/framework/types';

import { personKeys } from '~/lib/person-key';

import type { ShopCart } from '../cart/read-cart.ts';
import { refusesReviews } from '../review-requests/refuses-reviews.ts';

export async function mayAskReview(
    scope: MedusaContainer,
    { customer, email }: Pick<ShopCart, 'customer' | 'email'>,
): Promise<boolean> {
    const { emailKey = null } = personKeys({ email: email ?? customer?.email });
    return !(await refusesReviews(scope, emailKey));
}
