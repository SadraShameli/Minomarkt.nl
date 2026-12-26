import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import {
    type SearchFound,
    SearchQuestion,
} from '@minomarkt/shared/shapes/search';

import { searchShop } from '../../../../workflows/search/search-shop.ts';

const NOTHING: SearchFound = { dishIds: [], packageIds: [] };

export async function GET(
    { query, scope }: MedusaRequest,
    response: MedusaResponse<SearchFound>,
): Promise<void> {
    const question = SearchQuestion.safeParse(query);
    response
        .set('cache-control', 'no-store')
        .json(
            question.success
                ? await searchShop(scope, question.data)
                : NOTHING,
        );
}
