import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import {
    type SavedDishes,
    SaveDishInput,
} from '@minomarkt/shared/shapes/own-dishes';
import { ActorKind } from '@minomarkt/shared/values/people';

import { requireCustomer } from '~/modules/people/access/require-customer';
import {
    readSavedDishes,
    saveDishForCustomer,
} from '~/workflows/menu/save-dish-for-customer';
import { readBody } from '~/workflows/settings/input';

export async function GET(
    { auth_context, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SavedDishes>,
): Promise<void> {
    const { customerId } = await requireCustomer(scope, auth_context);
    response
        .set('cache-control', 'no-store')
        .json(await readSavedDishes(scope, customerId));
}

export async function POST(
    { auth_context, body, scope }: AuthenticatedMedusaRequest<unknown>,
    response: MedusaResponse<SavedDishes>,
): Promise<void> {
    const { customerId } = await requireCustomer(scope, auth_context);
    const { result } = await saveDishForCustomer(scope).run({
        input: {
            actor: { customerId, kind: ActorKind.Customer },
            wish: readBody(SaveDishInput, body),
        },
    });
    response.json(result);
}
