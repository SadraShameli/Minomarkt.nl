import type { ActionKey } from '@minomarkt/shared/shapes/basics';
import { useRef, useState } from 'react';

import { showMessage } from '~/components/messages';
import { usePageOwner } from '~/features/account/frame/page-owner';
import { answerInTime, LONGEST_WAIT_FOR_ORDER_MS } from '~/lib/answer-in-time';
import { openAddress, replaceAddress } from '~/lib/i18n/open-address';
import { routes } from '~/lib/routes';
import type { OrderAccess } from '~/server/shop';

import { submitOrderAgain } from './actions';

function storageName(orderNumber: string): string {
    return `mino-order-again-${orderNumber}`;
}

function keyOfLink(orderNumber: string): ActionKey {
    const made = crypto.randomUUID();
    try {
        const name = storageName(orderNumber);
        const kept = window.sessionStorage.getItem(name);
        if (kept !== null) {
            return kept;
        }
        window.sessionStorage.setItem(name, made);
    } catch (error) {
        reportError(error);
    }
    return made;
}

function forgetKeyOfLink(orderNumber: string): void {
    try {
        window.sessionStorage.removeItem(storageName(orderNumber));
    } catch (error) {
        reportError(error);
    }
}

export interface OrderedOrder {
    readonly fromLink: boolean;
    readonly order: OrderAccess;
}

export function useOrderAgain({ fromLink, order }: OrderedOrder) {
    const owner = usePageOwner();
    const key = useRef<string | null>(null);
    const [isBusy, setIsBusy] = useState(false);

    async function orderAgain(): Promise<void> {
        if (isBusy) {
            return;
        }
        setIsBusy(true);
        const attempt = (key.current ??= fromLink
            ? keyOfLink(order.number)
            : crypto.randomUUID());
        const answer = await answerInTime(
            () => submitOrderAgain({ fromLink, key: attempt, order, owner }),
            LONGEST_WAIT_FOR_ORDER_MS,
        );
        if (answer !== true) {
            setIsBusy(false);
            showMessage({ kind: 'error', text: answer });
            return;
        }
        if (fromLink) {
            forgetKeyOfLink(order.number);
            replaceAddress(routes.cart);
        } else {
            openAddress(routes.cart);
        }
    }

    return { isBusy, orderAgain };
}
