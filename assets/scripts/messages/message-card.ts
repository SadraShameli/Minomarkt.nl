import {
    type MinoToastSource,
    type ToastMessage,
    ToastSource,
    ToastType,
} from '~/scripts/types';
import { DESKTOP_QUERY, unbroken } from '~/scripts/utils';

enum CardSelector {
    Body = '[data-mino-toast-body]',
    Close = '[data-mino-toast-close]',
    Link = '[data-mino-toast-link]',
    Mark = '[data-mino-toast-mark]',
    Message = '[data-mino-toast-message]',
    Photo = '[data-mino-toast-photo]',
    Undo = '[data-mino-toast-undo]',
}

const SHOWN_MS = { desktop: 6000, phone: 4000 } as const;
const SHORTEST_MS = 1200;

function templateOf(type: string): HTMLTemplateElement | null {
    return document.querySelector<HTMLTemplateElement>(
        `template[data-mino-toast-template="${type}"]`,
    );
}

function paragraph(fill: (paragraph: HTMLElement) => void): HTMLElement {
    const element = document.createElement('p');
    fill(element);

    return element;
}

function textOf(element: Element | null): string {
    return element?.textContent?.trim().replace(/\s+/g, ' ') ?? '';
}

export class MessageCard {
    public isSeen = false;

    public readonly text: string;

    private left: number = SHOWN_MS.desktop;

    private startedAt = 0;

    private timer = 0;

    private constructor(
        public readonly element: HTMLElement,
        public readonly isError: boolean,
        public readonly source: MinoToastSource,
        private readonly stays: boolean,
        public readonly undoKeys: readonly string[],
        public readonly undo?: () => void,
    ) {
        this.text = textOf(element.querySelector(CardSelector.Message));
        if (this.onlyConfirms && !window.matchMedia(DESKTOP_QUERY).matches) {
            this.left = SHOWN_MS.phone;
        }
    }

    public static of(message: ToastMessage): MessageCard | null {
        const element = templateOf(
            message.type,
        )?.content.firstElementChild?.cloneNode(true);
        if (!(element instanceof HTMLElement)) {
            return null;
        }

        element.querySelector(CardSelector.Message)?.replaceChildren(
            ...(message.lines?.map((line) =>
                paragraph((place) => {
                    place.innerHTML = unbroken(line);
                }),
            ) ?? [
                paragraph((place) => {
                    place.textContent = unbroken(message.message);
                }),
            ]),
        );
        const link = element.querySelector<HTMLAnchorElement>(
            CardSelector.Link,
        );
        if (link && message.link) {
            link.href = message.link;
            link.hidden = false;
        }
        const undo = element.querySelector<HTMLElement>(CardSelector.Undo);
        const undoKeys = message.undoKeys ?? [];
        if (undo && (undoKeys.length > 0 || message.undo)) {
            undo.hidden = false;
        }
        const photo = element.querySelector<HTMLImageElement>(
            CardSelector.Photo,
        );
        if (photo && message.photo) {
            photo.src = message.photo;
            photo.hidden = false;
            element.querySelector(CardSelector.Mark)?.remove();
        }

        return new MessageCard(
            element,
            message.type === ToastType.Error,
            message.source ?? ToastSource.Page,
            message.stays ?? false,
            undoKeys,
            message.undo,
        );
    }

    public static adopt(element: HTMLElement): MessageCard {
        const { minoToast, minoToastSource, minoToastStays } = element.dataset;

        return new MessageCard(
            element,
            minoToast === ToastType.Error,
            Object.values(ToastSource).find(
                (source) => source === minoToastSource,
            ) ?? ToastSource.Page,
            minoToastStays !== undefined,
            [],
        );
    }

    public get body(): HTMLElement {
        return (
            this.element.querySelector<HTMLElement>(CardSelector.Body) ??
            this.element
        );
    }

    public get closeButton(): HTMLElement | null {
        return this.element.querySelector<HTMLElement>(CardSelector.Close);
    }

    public get mayLeave(): boolean {
        return !this.isError && !this.stays;
    }

    public get onlyConfirms(): boolean {
        return (
            this.mayLeave &&
            this.undoKeys.length === 0 &&
            this.undo === undefined
        );
    }

    public closes(target: Element): boolean {
        return target.closest(CardSelector.Close) !== null;
    }

    public undoes(target: Element): boolean {
        return target.closest(CardSelector.Undo) !== null;
    }

    public hold(): void {
        if (this.timer !== 0) {
            window.clearTimeout(this.timer);
            this.timer = 0;
            this.left -= performance.now() - this.startedAt;
        }
    }

    public run(leave: () => void): void {
        this.hold();
        if (!this.isSeen || !this.mayLeave) {
            return;
        }
        this.startedAt = performance.now();
        this.timer = window.setTimeout(
            () => {
                this.timer = 0;
                leave();
            },
            Math.max(this.left, SHORTEST_MS),
        );
    }
}
