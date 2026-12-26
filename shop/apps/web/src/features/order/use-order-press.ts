import { useRef, useState } from 'react';

import { showMessage } from '~/components/messages';
import { keepMessages } from '~/features/order-again/kept-messages';
import { answerInTime } from '~/lib/answer-in-time';

import type { AskedOrder } from './order-address';
import { AfterPress, type PressAnswer } from './press-answer';

const CART = '/cart/';

export interface OrderPress {
    readonly key: string;
    readonly order: AskedOrder;
}

export function useOrderPress(
    order: AskedOrder,
    submit: (press: OrderPress) => Promise<PressAnswer>,
) {
    const key = useRef<string | null>(null);
    const [isBusy, setIsBusy] = useState(false);

    function stay(text: string): void {
        setIsBusy(false);
        showMessage({ kind: 'error', text });
    }

    async function press(): Promise<void> {
        if (isBusy) {
            return;
        }
        setIsBusy(true);
        const attempt = (key.current ??= crypto.randomUUID());
        const answer = await answerInTime(() =>
            submit({ key: attempt, order }),
        );
        if (typeof answer === 'string') {
            stay(answer);
            return;
        }
        switch (answer.after) {
            case AfterPress.LookAgain:
                window.location.reload();
                return;
            case AfterPress.Stay:
                if (!answer.isUnknown) {
                    key.current = null;
                }
                stay(answer.text);
                return;
            case AfterPress.ToCart:
                keepMessages(answer.messages);
                window.location.assign(CART);
        }
    }

    return { isBusy, press };
}
