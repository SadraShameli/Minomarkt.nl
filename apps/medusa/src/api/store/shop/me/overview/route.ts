import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { AccountOverview } from '@minomarkt/shared/shapes/account';

import { languageOf } from '~/api/store/shop/visitor';
import { requireCustomer } from '~/modules/people/access/require-customer';
import { readOverview } from '~/workflows/account/read-overview';

export async function GET(
    { auth_context, locale, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<AccountOverview>,
): Promise<void> {
    const { customerId } = await requireCustomer(scope, auth_context);
    response
        .set('cache-control', 'no-store')
        .json(await readOverview(scope, customerId, languageOf({ locale })));
}
