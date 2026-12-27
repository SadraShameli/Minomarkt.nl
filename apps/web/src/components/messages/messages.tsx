'use client';

import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';

import { ButtonLink } from '~/components/page/button-link';
import { toastActionStyle } from '~/components/ui/sonner';
import { documentLocale } from '~/lib/i18n/document-locale';
import { faultsIn } from '~/lib/i18n/faults-in';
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

interface MessageButton {
    readonly run: () => void;
    readonly text: string;
}

interface StandingMessage {
    readonly id: number | string;
    readonly key: string;
    readonly source: MessageSource;
}

const SHOWN_MS = { computer: 6000, phone: 4000 } as const;
const PHONE_QUERY = '(width < 801px)';

let standing: readonly StandingMessage[] = [];
let missingPartAt: null | string = null;

function keyOf({
    kind,
    text,
    undo,
}: Pick<ScreenMessage, 'kind' | 'text' | 'undo'>): string {
    return [kind, text, undo?.key ?? ''].join('|');
}

function shownTime({ kind, stays, undo }: ScreenMessage): number {
    if (kind === MessageType.Error || stays) {
        return Infinity;
    }
    return !undo && window.matchMedia(PHONE_QUERY).matches
        ? SHOWN_MS.phone
        : SHOWN_MS.computer;
}

function forget({ id }: Pick<StandingMessage, 'id'>): void {
    standing = standing.filter((message) => message.id !== id);
}

function closeAll(messages: readonly StandingMessage[]): void {
    for (const message of messages) {
        toast.dismiss(message.id);
        forget(message);
    }
}

function actionOf(link: ScreenMessage['link'], button?: MessageButton) {
    if (button) {
        return {
            label: <span className="link-line">{button.text}</span>,
            onClick: () => {
                holdPress()();
                button.run();
            },
        };
    }
    return (
        link && (
            <ButtonLink
                as="a"
                className={toastActionStyle}
                href={link.address}
                size="link"
                variant="link"
            >
                <span className="link-line">{link.text}</span>
                <ArrowRight className="rtl:-scale-x-100" />
            </ButtonLink>
        )
    );
}

function put(message: ScreenMessage, button?: MessageButton): void {
    const { kind, link, photo, source = MessageSource.Page, text } = message;
    const lines = message.lines ?? [text];
    const key = keyOf(message);
    closeAll(standing.filter((known) => known.key === key));
    const id = toast[kind](
        lines.map((line) => <p key={line}>{unbroken(line)}</p>),
        {
            action: actionOf(link, button),
            duration: shownTime(message),
            icon: photo && (
                <div className="size-size-44-52 overflow-clip rounded-corner-12-14 [&_img]:size-full [&_img]:object-cover">
                    {photo}
                </div>
            ),
            onAutoClose: forget,
            onDismiss: forget,
        },
    );
    standing = [...standing, { id, key, source }];
}

export function showMessage(message: ScreenMessage): void {
    const { undo } = message;
    put(
        message,
        undo && { run: undo.run, text: faultsIn(documentLocale()).undo },
    );
}

export function replaceMessages(
    source: MessageSource,
    messages: readonly Omit<ScreenMessage, 'source'>[],
): void {
    const kept = new Set(messages.map(keyOf));
    closeAll(
        standing.filter(
            (message) => message.source === source && !kept.has(message.key),
        ),
    );
    for (const message of messages) {
        if (!standing.some(({ key }) => key === keyOf(message))) {
            showMessage({ ...message, source });
        }
    }
}

export function showMissingPart(): void {
    const { pathname } = window.location;
    if (missingPartAt === pathname) {
        return;
    }
    missingPartAt = pathname;
    const { missingPart, reload } = faultsIn(documentLocale());
    put(
        {
            kind: MessageType.Error,
            text: missingPart,
        },
        {
            run: () => window.location.reload(),
            text: reload,
        },
    );
}
