'use client';

import { ArrowRight } from 'lucide-react';
import { toast } from 'sonner';

import { TYPED_FIELD } from '~/components/frame/keep-presses';
import { ButtonLink } from '~/components/page/button-link';
import { toastActionStyle } from '~/components/ui/sonner';
import { pageFaults } from '~/lib/i18n/page-faults';
import { letGo } from '~/lib/leaving';
import { holdPress } from '~/lib/press-guard';
import { unbroken } from '~/lib/unbroken';

import {
    MessageSource,
    MessageType,
    type ScreenMessage,
} from './screen-message';

export { Toaster } from '~/components/ui/sonner';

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
            action: actionOf(
                link,
                button && {
                    ...button,
                    run: () => {
                        standing = standing.filter(
                            (known) => known.key !== key,
                        );
                        button.run();
                    },
                },
            ),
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
    put(message, undo && { run: undo.run, text: pageFaults().undo });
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
        if (standing.every(({ key }) => key !== keyOf(message))) {
            showMessage({ ...message, source });
        }
    }
}

function hasTyped(): boolean {
    return document.querySelector(TYPED_FIELD) !== null;
}

export function askToReload(
    text: string,
    keepTyped = (): boolean => !hasTyped(),
): void {
    const { reload, reloadAnyway, typedIsLost } = pageFaults();
    const reason = { kind: MessageType.Error, text } as const;
    const load = (): void => {
        letGo();
        window.location.reload();
    };
    if (standing.some(({ key }) => key === keyOf(reason))) {
        return;
    }
    put(reason, {
        run: () => {
            if (keepTyped()) {
                load();
            } else {
                put(
                    { kind: MessageType.Error, text: typedIsLost },
                    { run: load, text: reloadAnyway },
                );
            }
        },
        text: reload,
    });
}

export function showMissingPart(): void {
    askToReload(pageFaults().missingPart);
}
