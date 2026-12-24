import { MessageStack } from '~/scripts/messages';
import {
    type MinoToastType,
    type ToastMessage,
    ToastType,
} from '~/scripts/types';
import { emit, on } from '~/scripts/utils';

const MISSING_PART = 'template[data-mino-toast-missing]';

class MinoToast {
    private static stack: MessageStack | null = null;

    public static init(): void {
        MinoToast.stack = MessageStack.find((keys) =>
            emit('mino:cart:undo', { keys: [...keys] }),
        );
        on('mino:toast', (message) => MinoToast.stack?.show(message));
        on('mino:toasts:replaced', ({ messages, source }) =>
            MinoToast.stack?.replace(source, messages),
        );
        on('mino:part:missing', () => {
            const card =
                document.querySelector<HTMLTemplateElement>(MISSING_PART);
            if (card) {
                MinoToast.stack?.adopt(card);
            }
        });
        window.MinoToast = MinoToast;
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

    private static show(
        type: MinoToastType,
        message: string,
        link?: string,
    ): void {
        const toast: ToastMessage = { message, type };
        MinoToast.stack?.show(link ? { ...toast, link } : toast);
    }
}

declare global {
    interface Window {
        MinoToast: typeof MinoToast;
    }
}

MinoToast.init();
