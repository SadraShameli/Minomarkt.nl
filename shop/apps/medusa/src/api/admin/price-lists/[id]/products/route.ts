import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { HttpTypes } from '@medusajs/framework/types';
import { MedusaError } from '@medusajs/framework/utils';
import {
    fetchPriceList,
    fetchPriceListPriceIdsForProduct,
} from '@medusajs/medusa/api/admin/price-lists/helpers';
import type { AdminRemoveProductsPriceListType } from '@medusajs/medusa/api/admin/price-lists/validators';
import { Id } from '@minomarkt/shared/shapes/basics';

import { asOfferWork } from '../../../../../workflows/catalogue/price-list-work.ts';
import {
    NO_PRICES,
    setOffer,
} from '../../../../../workflows/catalogue/set-offer.ts';

export async function POST(
    request: AuthenticatedMedusaRequest<AdminRemoveProductsPriceListType>,
    response: MedusaResponse<HttpTypes.AdminPriceListResponse>,
): Promise<void> {
    const { params, queryConfig, scope, validatedBody } = request;
    const { remove = [] } = validatedBody;
    const listId = Id.parse(params.id);
    if (remove.length === 0) {
        throw new MedusaError(
            MedusaError.Types.INVALID_DATA,
            'Kies eerst welke gerechten uit de aanbieding gaan.',
        );
    }
    await asOfferWork(request, listId, async (act) => {
        const removed = await fetchPriceListPriceIdsForProduct(
            listId,
            remove,
            scope,
        );
        await setOffer(scope).run({
            input: {
                ...act,
                list: {},
                listId,
                prices: { ...NO_PRICES, delete: removed },
            },
        });
    });
    response.json({
        price_list: await fetchPriceList(listId, scope, queryConfig.fields),
    });
}
