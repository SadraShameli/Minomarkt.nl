import type { MedusaContainer } from '@medusajs/framework/types';

import { personKeys } from '~/lib/person-key';
import type { ShopCart } from '~/workflows/cart/read-cart';
import { refusesReviews } from '~/workflows/review-requests/refuses-reviews';

export async function mayAskReview(
    scope: MedusaContainer,
    { customer, email }: Pick<ShopCart, 'customer' | 'email'>,
): Promise<boolean> {
    const { emailKey = null } = personKeys({ email: email ?? customer?.email });
    return !(await refusesReviews(scope, emailKey));
}
