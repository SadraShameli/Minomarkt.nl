import { MISSING_PART_ID } from '~/components/frame/keep-presses';
import { onDemand } from '~/lib/on-demand';

import type { MessageSource, ScreenMessage } from './screen-message';

export const shownMessages = onDemand(() => import('./shown-messages'));

type ShownMessages = Awaited<ReturnType<typeof shownMessages.load>>;

async function inTurn(show: (messages: ShownMessages) => void): Promise<void> {
    try {
        show(await shownMessages.load());
    } catch (error) {
        reportError(error);
        document
            .querySelector(`#${MISSING_PART_ID}`)
            ?.removeAttribute('hidden');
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

export function askToReload(text: string, keepTyped?: () => boolean): void {
    void inTurn((messages) => {
        messages.askToReload(text, keepTyped);
    });
}

export function showMissingPart(): void {
    void inTurn((messages) => {
        messages.showMissingPart();
    });
}
