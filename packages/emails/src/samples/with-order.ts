import * as z from 'zod';

import type { CustomerOrder } from '../lib/values.ts';
import type { Sample } from './index.ts';

export type OrderedDishes = Pick<
    CustomerOrder,
    'amounts' | 'lines' | 'openCents' | 'paidCents'
>;

const WithOrder = z.looseObject({
    order: z.looseObject({ lines: z.array(z.unknown()), openCents: z.int() }),
});

export function withDishesOf(
    sample: Sample,
    { amounts, lines, openCents, paidCents }: OrderedDishes,
): Sample {
    const values = WithOrder.safeParse(sample.values);
    if (!values.success) {
        return sample;
    }
    const { order } = values.data;
    const total = Math.max(0, openCents + paidCents);
    const isOpen = order.openCents > 0;
    return {
        ...sample,
        values: {
            ...values.data,
            order: {
                ...order,
                amounts,
                lines,
                openCents: isOpen ? total : 0,
                paidCents: isOpen ? 0 : total,
            },
        },
    };
}
