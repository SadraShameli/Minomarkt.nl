import * as z from 'zod';

import { PassedMessage } from '~/components/messages/passed-message';

const STORAGE_NAME = 'mino-order-again';

const KeptMessages = z.array(PassedMessage);

export function keepMessages(messages: readonly PassedMessage[]): void {
    try {
        window.sessionStorage.setItem(STORAGE_NAME, JSON.stringify(messages));
    } catch (error) {
        reportError(error);
    }
}

export function takeMessages(): readonly PassedMessage[] {
    try {
        const kept: unknown = JSON.parse(
            window.sessionStorage.getItem(STORAGE_NAME) ?? '[]',
        );
        window.sessionStorage.removeItem(STORAGE_NAME);
        return KeptMessages.safeParse(kept).data ?? [];
    } catch (error) {
        reportError(error);
        return [];
    }
}
