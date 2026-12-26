import { useRef, useState } from 'react';

import { showMessage } from '~/components/messages';
import { answerInTime } from '~/lib/answer-in-time';
import type { OrderAccess } from '~/server/shop';

import { submitOrderAgain } from './actions';
import { keepMessages } from './kept-messages';

const CART = '/cart/';

export interface OrderedOrder {
    readonly fromLink: boolean;
    readonly order: OrderAccess;
}

export function useOrderAgain({ fromLink, order }: OrderedOrder) {
    const key = useRef<string | null>(null);
    const [isBusy, setIsBusy] = useState(false);

    async function orderAgain(): Promise<void> {
        if (isBusy) {
            return;
        }
        setIsBusy(true);
        const attempt = (key.current ??= crypto.randomUUID());
        const messages = await answerInTime(() =>
            submitOrderAgain({ fromLink, key: attempt, order }),
        );
        if (typeof messages === 'string') {
            setIsBusy(false);
            showMessage({ kind: 'error', text: messages });
            return;
        }
        keepMessages(messages);
        window.location.assign(CART);
    }

    return { isBusy, orderAgain };
}
