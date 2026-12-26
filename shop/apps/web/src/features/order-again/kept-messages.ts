import * as z from 'zod';

import { takeSentences } from './message-cookie';
import { AgainMessage } from './result-messages';

const STORAGE_NAME = 'mino-order-again';

const KeptMessages = z.array(AgainMessage);

export function keepMessages(messages: readonly AgainMessage[]): void {
    try {
        window.sessionStorage.setItem(STORAGE_NAME, JSON.stringify(messages));
    } catch (error) {
        reportError(error);
    }
}

function takeFromTab(): readonly AgainMessage[] {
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

export function takeMessages(): readonly AgainMessage[] {
    return [
        ...takeFromTab(),
        ...takeSentences().map((text) => ({ kind: 'info', text }) as const),
    ];
}
