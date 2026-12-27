import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { fetchPriceList } from '@medusajs/medusa/api/admin/price-lists/helpers';
import type { AdminCreatePriceListType } from '@medusajs/medusa/api/admin/price-lists/validators';

import { asOfferWork } from '~/workflows/catalogue/price-list-work';
import { NO_PRICES, setOffer } from '~/workflows/catalogue/set-offer';

export async function POST(
    request: AuthenticatedMedusaRequest<AdminCreatePriceListType>,
    response: MedusaResponse<{ price_list: unknown }>,
): Promise<void> {
    const { queryConfig, scope, validatedBody } = request;
    const { prices = [], ...list } = validatedBody;
    const { listId } = await asOfferWork(request, null, async (act) => {
        const { result } = await setOffer(scope).run({
            input: {
                ...act,
                list,
                listId: null,
                prices: { ...NO_PRICES, create: prices },
            },
        });
        return result;
    });
    const priceList: unknown = await fetchPriceList(
        listId,
        scope,
        queryConfig.fields,
    );
    response.json({ price_list: priceList });
}
