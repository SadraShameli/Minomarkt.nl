import * as z from 'zod/mini';

export const ToastType = {
    Success: 'success',
    Error: 'error',
    Info: 'info',
} as const;

export const ToastSource = {
    Page: 'page',
    Cart: 'cart',
    Checkout: 'checkout',
    CartChange: 'cart-change',
    CheckoutUpdate: 'checkout-update',
    Form: 'form',
    List: 'list',
    Wishlist: 'wishlist',
} as const;

export const toastSchema = z.object({
    type: z.enum(ToastType),
    message: z.string(),
    lines: z.optional(z.array(z.string())),
    link: z.optional(z.string()),
    photo: z.optional(z.string()),
    source: z.optional(z.enum(ToastSource)),
    stays: z.optional(z.boolean()),
    undoKeys: z.optional(z.array(z.string())),
});

export type MinoToastType = z.infer<typeof toastSchema>['type'];
export type MinoToastSource = (typeof ToastSource)[keyof typeof ToastSource];
export type ToastMessage = z.infer<typeof toastSchema> & {
    undo?: () => void;
};
