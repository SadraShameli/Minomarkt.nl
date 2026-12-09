import { Toast } from 'bootstrap';

import { type MinoToastType, ToastType } from '~/scripts/types';
import { on } from '~/scripts/utils';

export class MinoToast {
    private static readonly CONTAINER_ID = 'mino-toast-container';
    private static readonly TEMPLATE_ID = 'mino-toast-template';
    private static readonly DEFAULT_DELAY_MS = 3500;
    private static readonly ERROR_DELAY_MS = 6000;

    public static init(): void {
        on('mino:toast', ({ type, message, link }) =>
            MinoToast.show(type, message, link),
        );
        window.MinoToast = MinoToast;
        MinoToast.consumeMessages();
    }

    private static consumeMessages(): void {
        document
            .querySelectorAll('[data-mino-toast-type]')
            .forEach((element) => {
                if (!(element instanceof HTMLTemplateElement)) {
                    console.error(
                        '[Mino Toast] Queued messages must use templates',
                    );
                    return;
                }
                const type = Object.values(ToastType).find(
                    (type) => type === element.dataset.minoToastType,
                );
                if (type === undefined) {
                    console.error('[Mino Toast] Invalid queued message type');
                    return;
                }
                MinoToast.show(
                    type,
                    element.content.textContent?.trim() ?? '',
                    element.dataset.minoToastLink,
                );
                element.remove();
            });
    }

    public static success(message: string, link?: string): void {
        MinoToast.show(ToastType.Success, message, link);
    }

    public static error(message: string, link?: string): void {
        MinoToast.show(ToastType.Error, message, link);
    }

    public static info(message: string, link?: string): void {
        MinoToast.show(ToastType.Info, message, link);
    }

    private static clone(
        type: MinoToastType,
        message: string,
        link?: string,
    ): HTMLElement | null {
        const template = document.getElementById(MinoToast.TEMPLATE_ID);
        if (!(template instanceof HTMLTemplateElement)) {
            return null;
        }

        const root = template.content.firstElementChild?.cloneNode(true);
        if (!(root instanceof HTMLElement)) {
            return null;
        }

        root.classList.add(`mino-toast--${type}`);
        if (type === ToastType.Error) {
            root.setAttribute('role', 'alert');
            root.setAttribute('aria-live', 'assertive');
        }

        const body = root.querySelector<HTMLElement>('[data-mino-toast-body]');
        if (body) {
            const actionOnly = type === ToastType.Success && Boolean(link);
            body.textContent = actionOnly ? '' : message;
            body.hidden = actionOnly;
        }

        const action = root.querySelector<HTMLAnchorElement>(
            '[data-mino-toast-action]',
        );
        if (action && link) {
            action.href = link;
            action.hidden = false;
        }

        return root;
    }

    private static show(
        type: MinoToastType,
        message: string,
        link?: string,
    ): void {
        if (!message) {
            return;
        }

        const container = document.getElementById(MinoToast.CONTAINER_ID);
        const element = MinoToast.clone(type, message, link);
        if (!container || !element) {
            return;
        }

        container.appendChild(element);

        const toast = new Toast(element, {
            delay:
                type === ToastType.Error
                    ? MinoToast.ERROR_DELAY_MS
                    : MinoToast.DEFAULT_DELAY_MS,
            autohide: true,
        });
        element.addEventListener('hidden.bs.toast', () => element.remove(), {
            once: true,
        });
        toast.show();
    }
}

declare global {
    interface Window {
        MinoToast: typeof MinoToast;
    }
}

function init(): void {
    MinoToast.init();
}

init();
