import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import type { Received } from '@minomarkt/shared/shapes/answers';
import { StockAlertInput } from '@minomarkt/shared/shapes/own-dishes';

import { readInput } from '~/api/read-input';
import { languageOf } from '~/api/store/shop/visitor';
import { askStockAlert } from '~/workflows/menu/ask-stock-alert';

export async function POST(
    request: MedusaRequest,
    response: MedusaResponse<Received>,
): Promise<void> {
    await askStockAlert(request.scope).run({
        input: {
            ...readInput(StockAlertInput, request.body),
            language: languageOf(request),
        },
    });
    response.status(201).json({ received: true });
}
