import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { HttpTypes } from '@medusajs/framework/types';
import { fetchPriceList } from '@medusajs/medusa/api/admin/price-lists/helpers';
import type { AdminCreatePriceListType } from '@medusajs/medusa/api/admin/price-lists/validators';

import { asOfferWork } from '../../../workflows/catalogue/price-list-work.ts';
import {
    NO_PRICES,
    setOffer,
} from '../../../workflows/catalogue/set-offer.ts';

export async function POST(
    request: AuthenticatedMedusaRequest<AdminCreatePriceListType>,
    response: MedusaResponse<HttpTypes.AdminPriceListResponse>,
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
    response.json({
        price_list: await fetchPriceList(listId, scope, queryConfig.fields),
    });
}
