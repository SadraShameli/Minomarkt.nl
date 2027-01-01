import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { captureError } from '@minomarkt/observability/logger';
import type {
    OwnAllergens,
    SignedInVisitor,
} from '@minomarkt/shared/shapes/own-dishes';

import { languageOf } from '~/api/store/shop/visitor';
import { requireCustomer } from '~/modules/people/access/require-customer';
import {
    allergensInLanguage,
    readOwnAllergens,
} from '~/workflows/menu/save-allergens';
import { readSavedDishes } from '~/workflows/menu/save-dish-for-customer';

async function orNothing<Part>(reading: Promise<Part>): Promise<Part | null> {
    try {
        return await reading;
    } catch (error) {
        captureError(error, { tag: 'visitor' });
        return null;
    }
}

async function readAllergens(
    request: AuthenticatedMedusaRequest,
    customerId: string,
): Promise<OwnAllergens> {
    const { scope } = request;
    const own = await readOwnAllergens(scope, customerId);
    return allergensInLanguage(scope, languageOf(request), own);
}

export async function GET(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<SignedInVisitor>,
): Promise<void> {
    const { auth_context, scope } = request;
    const { customerId } = await requireCustomer(scope, auth_context);
    const [allergens, saved] = await Promise.all([
        orNothing(readAllergens(request, customerId)),
        orNothing(readSavedDishes(scope, customerId)),
    ]);
    response.set('cache-control', 'no-store').json({
        allergens,
        customerId,
        savedDishIds: saved?.dishIds ?? null,
    });
}
