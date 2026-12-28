import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { type Account, DetailsInput } from '@minomarkt/shared/shapes/account';
import { ActorKind } from '@minomarkt/shared/values/people';

import { readInput } from '~/api/read-input';
import { languageOf } from '~/api/store/shop/visitor';
import { requireCustomer } from '~/modules/people/access/require-customer';
import { readAccount } from '~/workflows/account/read-account';
import { saveDetails } from '~/workflows/account/save-details';

export async function GET(
    { auth_context, locale, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<Account>,
): Promise<void> {
    const { customerId } = await requireCustomer(scope, auth_context);
    response
        .set('cache-control', 'no-store')
        .json(await readAccount(scope, customerId, languageOf({ locale })));
}

export async function POST(
    { auth_context, body, locale, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<Account>,
): Promise<void> {
    const { customerId } = await requireCustomer(scope, auth_context);
    await saveDetails(scope).run({
        input: {
            actor: { customerId, kind: ActorKind.Customer },
            details: readInput(DetailsInput, body),
        },
    });
    response.json(await readAccount(scope, customerId, languageOf({ locale })));
}
