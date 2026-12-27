import type { MedusaContainer } from '@medusajs/framework/types';
import { z } from 'zod';

import { readOrderNumbers } from '~/modules/orders/order-numbers';

export const OrderNumber = z
    .string()
    .trim()
    .transform((typed) => typed.replace(/^#/, ''))
    .pipe(z.string().regex(/^\d{1,9}$/));

export async function numbersOf(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<string[]> {
    const numbers = await readOrderNumbers(scope, orderIds);
    return [...numbers.values()].map((number) => `#${number}`);
}
