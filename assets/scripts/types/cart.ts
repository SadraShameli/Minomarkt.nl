import { z } from 'zod';

import { toastSchema } from './toast';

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

const addedPackageSchema = z.object({
    item_id: z.string(),
    item_name: z.string(),
    price: z.number(),
    quantity: z.number(),
});

export const cartResponseSchema = z.object({
    ok: z.boolean(),
    cartCount: z.number().nonnegative(),
    cartTotalHtml: z.string(),
    cartPageHtml: z.string(),
    items: z.array(cartItemSchema),
    addedItemKey: z.string().nullable().optional(),
    addedPackage: addedPackageSchema.nullable().optional(),
    messages: z.array(toastSchema).optional(),
    toast: toastSchema.nullable().optional(),
});

export type CartItem = z.infer<typeof cartItemSchema>;
export type CartResponse = z.infer<typeof cartResponseSchema>;
