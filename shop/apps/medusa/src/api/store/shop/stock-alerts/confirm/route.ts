import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { CodeInput, type Received } from '@minomarkt/shared/shapes/answers';

import { confirmStockAlert } from '~/workflows/stock-alerts/confirm-stock-alert';
import { readInput } from '~/api/read-input';

export async function POST(
    { body, scope }: MedusaRequest<unknown>,
    response: MedusaResponse<Received>,
): Promise<void> {
    await confirmStockAlert(scope).run({ input: readInput(CodeInput, body) });
    response.json({ received: true });
}
