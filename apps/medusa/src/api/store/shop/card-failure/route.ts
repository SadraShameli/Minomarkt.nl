import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import type { Received } from '@minomarkt/shared/shapes/basics';

import { warnAboutCardForm } from '~/workflows/payments/checkout-warning';

export async function POST(
    { scope }: MedusaRequest,
    response: MedusaResponse<Received>,
): Promise<void> {
    await warnAboutCardForm(scope);
    response.json({ received: true });
}
