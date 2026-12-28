import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { captureError } from '@minomarkt/observability/logger';
import type { OrderOrigin } from '@minomarkt/shared/shapes/measuring';
import { OrderSource } from '@minomarkt/shared/values/order';
import { z } from 'zod';

const COUNTS_FOR_SECONDS = 2 * 60 * 60;

const Mark = z.object({ fromLink: z.literal(true) });

function keyOf(cartId: string): string {
    return `order-again-link:${cartId}`;
}

export async function rememberLink(
    scope: MedusaContainer,
    cartId: string,
): Promise<void> {
    try {
        await scope.resolve(Modules.CACHING).set({
            data: { fromLink: true },
            key: keyOf(cartId),
            tags: [],
            ttl: COUNTS_FOR_SECONDS,
        });
    } catch (error) {
        captureError(error);
    }
}

export async function originOf(
    scope: MedusaContainer,
    cartId: string,
    origin: OrderOrigin,
): Promise<OrderOrigin> {
    try {
        const mark: unknown = await scope
            .resolve(Modules.CACHING)
            .get({ key: keyOf(cartId) });
        return Mark.safeParse(mark).success
            ? { detail: '', source: OrderSource.ReorderLink }
            : origin;
    } catch (error) {
        captureError(error);
        return origin;
    }
}
