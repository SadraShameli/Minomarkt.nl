import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import type { Received } from '@minomarkt/shared/shapes/answers';
import { StockAlertInput } from '@minomarkt/shared/shapes/own-dishes';

import { askStockAlert } from '~/workflows/menu/ask-stock-alert';
import { readInput } from '~/api/read-input';

export async function POST(
    { body, scope }: MedusaRequest<unknown>,
    response: MedusaResponse<Received>,
): Promise<void> {
    await askStockAlert(scope).run({
        input: readInput(StockAlertInput, body),
    });
    response.status(201).json({ received: true });
}
