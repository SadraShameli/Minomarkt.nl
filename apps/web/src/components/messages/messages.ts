'use client';

import type { ReactNode } from 'react';

import { createToastManager } from '~/components/ui/toast';
import { holdPress } from '~/lib/press-guard';
import { unbroken } from '~/lib/unbroken';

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

interface MessageAction {
    readonly run: () => void;
    readonly text: string;
}

export interface MessageData {
    readonly action?: MessageAction;
    readonly leavesAfter: number;
    readonly lines: readonly string[];
    readonly link?: ScreenMessage['link'];
    readonly onlyConfirms: boolean;
    readonly photo?: ReactNode;
}

export interface StandingMessage {
    readonly id: string;
    readonly kind: MessageType;
    readonly mayLeave: boolean;
    readonly onlyConfirms: boolean;
    readonly source: MessageSource;
}

export const MOST_MESSAGES = 4;

const SHOWN_MS = { computer: 6000, phone: 4000 } as const;
const PHONE_QUERY = '(width < 801px)';

export const messageManager = createToastManager<MessageData>();

let standing: readonly StandingMessage[] = [];
let waiting: (() => void)[] = [];
let isConnected = false;
let missingPartAt: null | string = null;

export function messageId({
    kind,
    text,
    undo,
}: Pick<ScreenMessage, 'kind' | 'text' | 'undo'>): string {
    return [kind, text, undo?.key ?? ''].join('|');
}

export function mayLeave({
    kind,
    stays = false,
}: Pick<ScreenMessage, 'kind' | 'stays'>): boolean {
    return kind !== MessageType.Error && !stays;
}

export function shownTime(message: ScreenMessage, isPhone: boolean): number {
    if (!mayLeave(message)) {
        return 0;
    }
    return isPhone && !message.undo ? SHOWN_MS.phone : SHOWN_MS.computer;
}

export function surplusOf(
    newestFirst: readonly StandingMessage[],
): StandingMessage | undefined {
    if (newestFirst.length <= MOST_MESSAGES) {
        return undefined;
    }
    const oldestFirst = newestFirst.slice(1).toReversed();
    return (
        oldestFirst.find((message) => message.mayLeave) ??
        oldestFirst.find(({ kind }) => kind !== MessageType.Error)
    );
}

function whenConnected(run: () => void): void {
    if (isConnected) {
        run();
    } else {
        waiting.push(run);
    }
}

function forget(id: string): void {
    standing = standing.filter((message) => message.id !== id);
}

function put(message: ScreenMessage, action?: MessageAction): void {
    const id = messageId(message);
    const { kind, lines, link, photo, source, text } = message;
    const leaves = mayLeave(message);
    const onlyConfirms = leaves && action === undefined;

    messageManager.close(id);
    standing = [
        {
            id,
            kind,
            mayLeave: leaves,
            onlyConfirms,
            source: source ?? MessageSource.Page,
        },
        ...standing,
    ];
    messageManager.add({
        data: {
            action,
            leavesAfter: shownTime(
                message,
                window.matchMedia(PHONE_QUERY).matches,
            ),
            lines: (lines ?? [text]).map(unbroken),
            link,
            onlyConfirms,
            photo,
        },
        id,
        onClose: () => forget(id),
        priority: kind === MessageType.Error ? 'high' : 'low',
        timeout: 0,
        type: kind,
    });

    const surplus = surplusOf(standing);
    if (surplus) {
        messageManager.close(surplus.id);
    }
}

function undoAction(
    id: string,
    undo: ScreenMessage['undo'],
): MessageAction | undefined {
    return (
        undo && {
            run: () => {
                holdPress()();
                messageManager.close(id);
                undo.run();
            },
            text: 'Ongedaan maken',
        }
    );
}

export function showMessage(message: ScreenMessage): void {
    whenConnected(() =>
        put(message, undoAction(messageId(message), message.undo)),
    );
}

export function replaceMessages(
    source: MessageSource,
    messages: readonly Omit<ScreenMessage, 'source'>[],
): void {
    whenConnected(() => {
        const kept = new Set(messages.map(messageId));
        standing
            .filter(
                (message) => message.source === source && !kept.has(message.id),
            )
            .forEach(({ id }) => messageManager.close(id));
        messages
            .filter(
                (message) =>
                    !standing.some(({ id }) => id === messageId(message)),
            )
            .forEach((message) => showMessage({ ...message, source }));
    });
}

export function showMissingPart(): void {
    const { pathname } = window.location;
    if (missingPartAt === pathname) {
        return;
    }
    missingPartAt = pathname;
    whenConnected(() =>
        put(
            {
                kind: MessageType.Error,
                text: 'Dit onderdeel kon niet worden geladen.',
            },
            {
                run: () => window.location.reload(),
                text: 'Pagina vernieuwen',
            },
        ),
    );
}

export function closeConfirmations(): void {
    standing
        .filter(({ onlyConfirms }) => onlyConfirms)
        .forEach(({ id }) => messageManager.close(id));
}

export function connectMessages(): () => void {
    isConnected = true;
    const kept = waiting;
    waiting = [];
    kept.forEach((run) => run());

    return () => {
        isConnected = false;
    };
}

interface StackPose {
    readonly tint: number;
    readonly turn: number;
    readonly x: number;
    readonly y: number;
}

export const STACK_POSES: readonly StackPose[] = [
    { tint: 0, turn: 0, x: 0, y: 0 },
    { tint: 0.55, turn: -1.7, x: -12, y: -16 },
    { tint: 0.8, turn: -3.4, x: -22, y: -31 },
    { tint: 1, turn: -5.1, x: -31, y: -45 },
];

export const OPEN_STACK_GAP = 10;
