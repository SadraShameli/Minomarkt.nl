import * as z from 'zod/mini';

import {
    LONGEST_EMAIL,
    LONGEST_NAME,
    LONGEST_NOTE,
} from '../values/lengths.ts';
import { PayMethod, WayToPay } from '../values/order.ts';

export const ChosenTime = z.object({
    day: z.iso.date(),
    start: z.iso.time({ precision: -1 }),
    end: z.iso.time({ precision: -1 }),
});
export type ChosenTime = z.infer<typeof ChosenTime>;

function shortText(longest: number) {
    return z.string().check(z.trim(), z.maxLength(longest));
}

export const CartDetails = z.partial(
    z.object({
        firstName: shortText(LONGEST_NAME),
        lastName: shortText(LONGEST_NAME),
        phone: shortText(50),
        email: shortText(LONGEST_EMAIL),
        note: shortText(LONGEST_NOTE),
        pickup: ChosenTime,
        pickupByShop: z.boolean(),
        way: z.enum(WayToPay),
        method: z.nullable(z.enum(PayMethod)),
    }),
);
export type CartDetails = z.infer<typeof CartDetails>;
