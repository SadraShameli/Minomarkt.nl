export const ToastType = {
    Success: 'success',
    Error: 'error',
    Info: 'info',
} as const;

export type MinoToastType = (typeof ToastType)[keyof typeof ToastType];
