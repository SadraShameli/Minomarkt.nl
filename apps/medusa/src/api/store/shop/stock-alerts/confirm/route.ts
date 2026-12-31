import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { CodeInput, type Received } from '@minomarkt/shared/shapes/basics';

import { readInput } from '~/api/read-input';
import { languageOf } from '~/api/store/shop/visitor';
import { confirmStockAlert } from '~/workflows/stock-alerts/confirm-stock-alert';

export async function POST(
    { body, locale, scope }: MedusaRequest,
    response: MedusaResponse<Received>,
): Promise<void> {
    await confirmStockAlert(scope).run({
        input: {
            ...readInput(CodeInput, body),
            language: languageOf({ locale }),
        },
    });
    response.json({ received: true });
}
