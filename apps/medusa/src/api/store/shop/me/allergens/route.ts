import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import {
    type OwnAllergens,
    SaveAllergensInput,
} from '@minomarkt/shared/shapes/own-dishes';
import { ActorKind } from '@minomarkt/shared/values/people';

import { readInput } from '~/api/read-input';
import { languageOf } from '~/api/store/shop/visitor';
import { requireCustomer } from '~/modules/people/access/require-customer';
import {
    readOwnAllergens,
    saveAllergens,
} from '~/workflows/menu/save-allergens';
import { termsInLanguage } from '~/workflows/menu/terms-in-language';

async function shownTo(
    request: AuthenticatedMedusaRequest,
    own: OwnAllergens,
): Promise<OwnAllergens> {
    return {
        ...own,
        allergens: await termsInLanguage(
            request.scope,
            languageOf(request),
            own.allergens,
        ),
    };
}

export async function GET(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<OwnAllergens>,
): Promise<void> {
    const { auth_context, scope } = request;
    const { customerId } = await requireCustomer(scope, auth_context);
    response
        .set('cache-control', 'no-store')
        .json(
            await shownTo(request, await readOwnAllergens(scope, customerId)),
        );
}

export async function POST(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<OwnAllergens>,
): Promise<void> {
    const { auth_context, body, scope } = request;
    const { customerId } = await requireCustomer(scope, auth_context);
    const { result } = await saveAllergens(scope).run({
        input: {
            actor: { customerId, kind: ActorKind.Customer },
            wish: readInput(SaveAllergensInput, body),
        },
    });
    response.json(await shownTo(request, result));
}
