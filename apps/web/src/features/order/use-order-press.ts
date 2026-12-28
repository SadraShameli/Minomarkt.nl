import type { Id } from '@minomarkt/shared/shapes/basics';
import { useRef, useState } from 'react';

import { showMessage } from '~/components/messages';
import { usePageOwner } from '~/features/account/frame/page-owner';
import { answerInTime, LONGEST_WAIT_FOR_ORDER_MS } from '~/lib/answer-in-time';
import { openAddress } from '~/lib/i18n/open-address';
import { routes } from '~/lib/routes';
import { useFreshPage } from '~/lib/use-fresh-page';

import type { AskedOrder } from './order-address';
import { AfterPress, type PressAnswer } from './press-answer';

export interface OrderPress {
    readonly key: string;
    readonly order: AskedOrder;
    readonly owner: Id | null;
}

export function useOrderPress(
    order: AskedOrder,
    submit: (press: OrderPress) => Promise<PressAnswer>,
) {
    const owner = usePageOwner();
    const key = useRef<string | null>(null);
    const [isBusy, setIsBusy] = useState(false);
    useFreshPage();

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
        const answer = await answerInTime(
            () => submit({ key: attempt, order, owner }),
            LONGEST_WAIT_FOR_ORDER_MS,
        );
        if (typeof answer === 'string') {
            stay(answer);
            return;
        }
        switch (answer.after) {
            case AfterPress.LookAgain: {
                window.location.reload();
                return;
            }
            case AfterPress.Stay: {
                if (!answer.isUnknown) {
                    key.current = null;
                }
                stay(answer.text);
                return;
            }
            case AfterPress.ToCart: {
                openAddress(routes.cart);
            }
        }
    }

    return { isBusy, press };
}
