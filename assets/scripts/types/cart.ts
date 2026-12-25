import * as z from 'zod/mini';

import { toastSchema } from './toast';

const cartItemAttributeSchema = z.object({
    label: z.string(),
    value: z.string(),
});

const cartItemSchema = z.object({
    key: z.string(),
    productId: z.number(),
    variationId: z.optional(z.number()),
    name: z.optional(z.string()),
    qty: z.optional(z.number()),
    unitPrice: z.number(),
    unitPriceHtml: z.optional(z.string()),
    lineSubtotalHtml: z.optional(z.string()),
    image: z.optional(z.string()),
    permalink: z.optional(z.string()),
    attributes: z.optional(z.array(cartItemAttributeSchema)),
});

const addedPackageSchema = z.object({
    item_id: z.string(),
    item_name: z.string(),
    price: z.number(),
    quantity: z.number(),
});

export const cartResponseSchema = z.object({
    ok: z.boolean(),
    cartCount: z.number().check(z.nonnegative()),
    cartTotalHtml: z.string(),
    cartPageHtml: z.string(),
    items: z.array(cartItemSchema),
    addedItemKey: z.optional(z.nullable(z.string())),
    addedPackage: z.optional(z.nullable(addedPackageSchema)),
    replacedItemKey: z.optional(z.nullable(z.string())),
    messages: z.optional(z.array(toastSchema)),
    toast: z.optional(z.nullable(toastSchema)),
});

export type CartItem = z.infer<typeof cartItemSchema>;
export type CartResponse = z.infer<typeof cartResponseSchema>;
