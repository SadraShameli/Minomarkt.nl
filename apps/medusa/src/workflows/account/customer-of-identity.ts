import { z } from 'zod';

const OfCustomer = z.object({ customer_id: z.string().min(1) });

export function customerIdOf(
    metadata: Record<string, unknown> | null | undefined,
): string | null {
    return OfCustomer.safeParse(metadata).data?.customer_id ?? null;
}
