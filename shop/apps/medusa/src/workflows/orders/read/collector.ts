import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { z } from 'zod';

export const AddressNotes = z
    .object({
        collector: z
            .object({ name: z.string(), phone: z.string() })
            .nullish(),
    })
    .nullish();

interface AddressWithNotes {
    readonly metadata?: z.infer<typeof AddressNotes>;
}

export function collectorOf(
    address: AddressWithNotes | null | undefined,
): OrderForStaff['collector'] {
    return address?.metadata?.collector ?? null;
}
