import type { ReactNode } from 'react';

export const MessageType = {
    Error: 'error',
    Info: 'info',
    Success: 'success',
} as const;

export type MessageType = (typeof MessageType)[keyof typeof MessageType];

export const MessageSource = {
    Cart: 'cart',
    Checkout: 'checkout',
    Form: 'form',
    List: 'list',
    Page: 'page',
    SavedDishes: 'saved-dishes',
    Session: 'session',
} as const;

export type MessageSource = (typeof MessageSource)[keyof typeof MessageSource];

export interface ScreenMessage {
    readonly kind: MessageType;
    readonly lines?: readonly string[];
    readonly link?: { readonly address: string; readonly text: string };
    readonly photo?: ReactNode;
    readonly source?: MessageSource;
    readonly stays?: boolean;
    readonly text: string;
    readonly undo?: { readonly key: string; readonly run: () => void };
}
