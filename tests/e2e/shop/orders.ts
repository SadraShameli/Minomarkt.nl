import { z } from 'zod';

import { askShop } from '../server/test-server.ts';

export const OrderStatus = {
    Completed: 'completed',
    PickedUp: 'picked-up',
    Processing: 'processing',
} as const;

type HandedOver = typeof OrderStatus.Completed | typeof OrderStatus.PickedUp;

const orderSchema = z.object({
    discount: z.number().int(),
    id: z.number().int(),
    isPaid: z.boolean(),
    lines: z.array(
        z.object({
            name: z.string(),
            quantity: z.number(),
            total: z.number().int(),
        }),
    ),
    number: z.string(),
    payment: z.string(),
    status: z.string(),
    total: z.number().int(),
});

const cartSchema = z.object({ count: z.number(), total: z.number().int() });

const couponSchema = z.object({ amount: z.number().int(), code: z.string() });

export type Coupon = z.infer<typeof couponSchema>;
export type Order = z.infer<typeof orderSchema>;
export type SavedCart = z.infer<typeof cartSchema>;

export async function savedOrder(id: number): Promise<Order> {
    return orderSchema.parse(await askShop('order', String(id)));
}

export async function handOver(
    id: number,
    status: HandedOver,
    { forgetsSent = false } = {},
): Promise<Order> {
    return orderSchema.parse(
        await askShop(
            'hand-over',
            String(id),
            status,
            ...(forgetsSent ? ['forget'] : []),
        ),
    );
}

export async function savedCart(visitor: string): Promise<SavedCart> {
    return cartSchema.parse(await askShop('cart', visitor));
}

export async function newCoupon(cents: number): Promise<Coupon> {
    return couponSchema.parse(await askShop('coupon', String(cents)));
}
