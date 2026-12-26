import type { MedusaResponse } from '@medusajs/framework/http';
import type { Received } from '@minomarkt/shared/shapes/answers';
import { captureException } from '@sentry/bun';

export async function answerFirst(
    response: MedusaResponse<Received>,
    work: () => Promise<unknown>,
): Promise<void> {
    response.json({ received: true });
    try {
        await work();
    } catch (error) {
        captureException(error);
    }
}
