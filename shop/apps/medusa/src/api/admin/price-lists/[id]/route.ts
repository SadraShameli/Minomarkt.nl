import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { HttpTypes } from '@medusajs/framework/types';
import { fetchPriceList } from '@medusajs/medusa/api/admin/price-lists/helpers';
import type { AdminUpdatePriceListType } from '@medusajs/medusa/api/admin/price-lists/validators';
import { Id } from '@minomarkt/shared/shapes/basics';

import { endOffer } from '../../../../workflows/catalogue/end-offer.ts';
import { asOfferWork } from '../../../../workflows/catalogue/price-list-work.ts';
import {
    NO_PRICES,
    setOffer,
} from '../../../../workflows/catalogue/set-offer.ts';

export async function POST(
    request: AuthenticatedMedusaRequest<AdminUpdatePriceListType>,
    response: MedusaResponse<HttpTypes.AdminPriceListResponse>,
): Promise<void> {
    const { params, queryConfig, scope, validatedBody: list } = request;
    const listId = Id.parse(params.id);
    await asOfferWork(request, listId, async (act) => {
        await setOffer(scope).run({
            input: { ...act, list, listId, prices: NO_PRICES },
        });
    });
    response.json({
        price_list: await fetchPriceList(listId, scope, queryConfig.fields),
    });
}

export async function DELETE(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<HttpTypes.AdminPriceListDeleteResponse>,
): Promise<void> {
    const { params, scope } = request;
    const listId = Id.parse(params.id);
    await asOfferWork(request, listId, async (act) => {
        await endOffer(scope).run({ input: { ...act, listId } });
    });
    response.json({ deleted: true, id: listId, object: 'price_list' });
}
