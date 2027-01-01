import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { SignedInVisitor } from '@minomarkt/shared/shapes/own-dishes';

import { languageOf } from '~/api/store/shop/visitor';
import { requireCustomer } from '~/modules/people/access/require-customer';
import {
    allergensInLanguage,
    readOwnAllergens,
} from '~/workflows/menu/save-allergens';
import { readSavedDishes } from '~/workflows/menu/save-dish-for-customer';

export async function GET(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<SignedInVisitor>,
): Promise<void> {
    const { auth_context, scope } = request;
    const { customerId } = await requireCustomer(scope, auth_context);
    const [own, { dishIds }] = await Promise.all([
        readOwnAllergens(scope, customerId),
        readSavedDishes(scope, customerId),
    ]);
    response.set('cache-control', 'no-store').json({
        allergens: await allergensInLanguage(scope, languageOf(request), own),
        customerId,
        savedDishIds: dishIds,
    });
}
