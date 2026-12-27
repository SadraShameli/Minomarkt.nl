import type { MedusaResponse } from '@medusajs/framework/http';
import { captureError } from '@minomarkt/observability/logger';
import type { Received } from '@minomarkt/shared/shapes/answers';

export async function answerFirst(
    response: MedusaResponse<Received>,
    work: () => Promise<unknown>,
): Promise<void> {
    response.json({ received: true });
    try {
        await work();
    } catch (error) {
        captureError(error);
    }
}
