import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import {
    type OwnAllergens,
    SaveAllergensInput,
} from '@minomarkt/shared/shapes/own-dishes';
import { ActorKind } from '@minomarkt/shared/values/people';

import { requireCustomer } from '../../../../../modules/people/access/require-customer.ts';
import {
    readOwnAllergens,
    saveAllergens,
} from '../../../../../workflows/menu/save-allergens.ts';
import { readInput } from '../../../../read-input.ts';

export async function GET(
    { auth_context, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<OwnAllergens>,
): Promise<void> {
    const { customerId } = await requireCustomer(scope, auth_context);
    response
        .set('cache-control', 'no-store')
        .json(await readOwnAllergens(scope, customerId));
}

export async function POST(
    { auth_context, body, scope }: AuthenticatedMedusaRequest<unknown>,
    response: MedusaResponse<OwnAllergens>,
): Promise<void> {
    const { customerId } = await requireCustomer(scope, auth_context);
    const { result } = await saveAllergens(scope).run({
        input: {
            actor: { customerId, kind: ActorKind.Customer },
            wish: readInput(SaveAllergensInput, body),
        },
    });
    response.json(result);
}
