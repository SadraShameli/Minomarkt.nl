import { z } from 'zod';

export const ToastType = {
    Success: 'success',
    Error: 'error',
    Info: 'info',
} as const;

export const ToastSource = {
    Page: 'page',
    Cart: 'cart',
    Checkout: 'checkout',
} as const;

export const toastSchema = z.object({
    type: z.enum(ToastType),
    message: z.string(),
    lines: z.array(z.string()).optional(),
    link: z.string().optional(),
    photo: z.string().optional(),
    source: z.enum(ToastSource).optional(),
    stays: z.boolean().optional(),
    undoKeys: z.array(z.string()).optional(),
});

export type MinoToastType = z.infer<typeof toastSchema>['type'];
export type MinoToastSource = (typeof ToastSource)[keyof typeof ToastSource];
export type ToastMessage = z.infer<typeof toastSchema> & {
    undo?: () => void;
};
