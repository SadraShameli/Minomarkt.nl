import type { ReactNode } from 'react';

import { MISSING_PART_ID } from '~/components/frame/keep-presses';
import { onDemand } from '~/lib/on-demand';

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

export const shownMessages = onDemand(() => import('./shown-messages'));

type ShownMessages = Awaited<ReturnType<typeof shownMessages.load>>;

async function inTurn(show: (messages: ShownMessages) => void): Promise<void> {
    try {
        show(await shownMessages.load());
    } catch (error) {
        reportError(error);
        document.getElementById(MISSING_PART_ID)?.removeAttribute('hidden');
    }
}

export function showMessage(message: ScreenMessage): void {
    void inTurn((messages) => {
        messages.showMessage(message);
    });
}

export function replaceMessages(
    source: MessageSource,
    wanted: readonly Omit<ScreenMessage, 'source'>[],
): void {
    if (wanted.length === 0 && !shownMessages.isAsked()) {
        return;
    }
    void inTurn((messages) => {
        messages.replaceMessages(source, wanted);
    });
}

export function askToReload(text: string, isFilledIn: boolean): void {
    void inTurn((messages) => {
        messages.askToReload(text, isFilledIn);
    });
}

export function showMissingPart(): void {
    void inTurn((messages) => {
        messages.showMissingPart();
    });
}
