import type * as z from 'zod';

import { askOrders, type OrderRefusal } from './api.ts';

export class RefusedReading extends Error {
    constructor(readonly refusal: OrderRefusal) {
        super(refusal.key);
    }
}

export async function readOrders<Content>(
    address: `/admin/shop/${string}`,
    content: z.ZodType<Content>,
    isOwnRefresh = false,
): Promise<Content> {
    const asked = await askOrders(address, content, { isOwnRefresh });
    if (asked.outcome === 'answered') {
        return asked.answer;
    }
    throw asked.outcome === 'refused'
        ? new RefusedReading(asked.refusal)
        : new Error('Reading never asks a question');
}
