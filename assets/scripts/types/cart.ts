import { z } from 'zod';

import { ToastType } from './toast';

const cartItemAttributeSchema = z.object({
    label: z.string(),
    value: z.string(),
});

const cartItemSchema = z.object({
    key: z.string(),
    productId: z.number(),
    variationId: z.number().optional(),
    name: z.string().optional(),
    qty: z.number().optional(),
    unitPrice: z.number(),
    unitPriceHtml: z.string().optional(),
    lineSubtotalHtml: z.string().optional(),
    image: z.string().optional(),
    permalink: z.string().optional(),
    attributes: z.array(cartItemAttributeSchema).optional(),
});

const cartToastSchema = z.object({
    type: z.enum(ToastType),
    message: z.string(),
    link: z.string().optional(),
});

export const cartResponseSchema = z.object({
    ok: z.boolean(),
    cartCount: z.number().nonnegative(),
    cartTotalHtml: z.string(),
    cartPageHtml: z.string(),
    items: z.array(cartItemSchema),
    addedItemKey: z.string().nullable().optional(),
    toast: cartToastSchema.nullable().optional(),
});

export type CartItemAttribute = z.infer<typeof cartItemAttributeSchema>;
export type CartItem = z.infer<typeof cartItemSchema>;
export type CartToast = z.infer<typeof cartToastSchema>;
export type CartResponse = z.infer<typeof cartResponseSchema>;
