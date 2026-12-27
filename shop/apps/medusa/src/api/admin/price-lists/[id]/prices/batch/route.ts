import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { listPrices } from '@medusajs/medusa/api/admin/price-lists/queries/list-prices';
import { adminPriceListPriceQueryFields } from '@medusajs/medusa/api/admin/price-lists/query-config';
import type {
    AdminCreatePriceListPriceType,
    AdminUpdatePriceListPriceType,
} from '@medusajs/medusa/api/admin/price-lists/validators';
import { Id } from '@minomarkt/shared/shapes/basics';

import { asOfferWork } from '~/workflows/catalogue/price-list-work';
import { setOffer } from '~/workflows/catalogue/set-offer';

interface PriceBatch {
    readonly create?: AdminCreatePriceListPriceType[];
    readonly delete?: string[];
    readonly update?: AdminUpdatePriceListPriceType[];
}

export async function POST(
    request: AuthenticatedMedusaRequest<PriceBatch>,
    response: MedusaResponse,
): Promise<void> {
    const { params, scope, validatedBody } = request;
    const { create = [], delete: removed = [], update = [] } = validatedBody;
    const listId = Id.parse(params.id);
    const { createdPriceIds, updatedPriceIds } = await asOfferWork(
        request,
        listId,
        async (act) => {
            const { result } = await setOffer(scope).run({
                input: {
                    ...act,
                    list: {},
                    listId,
                    prices: { create, delete: removed, update },
                },
            });
            return result;
        },
    );
    const readPrices = (ids: readonly string[]): Promise<unknown> =>
        listPrices([...ids], scope, adminPriceListPriceQueryFields);
    const [created, updated] = await Promise.all([
        readPrices(createdPriceIds),
        readPrices(updatedPriceIds),
    ]);
    response.json({
        created,
        deleted: { deleted: true, ids: removed, object: 'price' },
        updated,
    });
}
