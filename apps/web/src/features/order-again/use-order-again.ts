import type { ActionKey } from '@minomarkt/shared/shapes/basics';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';

import { showMessage } from '~/components/messages';
import { usePageOwner } from '~/features/account/frame/page-owner';
import { answerInTime, LONGEST_WAIT_FOR_ORDER_MS } from '~/lib/answer-in-time';
import { openAddress, replaceAddress } from '~/lib/i18n/open-address';
import { Unanswered } from '~/lib/query/answered';
import { KeyOwner } from '~/lib/query/query-keys';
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
    const client = useQueryClient();
    const owner = usePageOwner();
    const key = useRef<string | null>(null);
    const mutationKey = [KeyOwner.Order, order.number, 'again'];
    const { isPending, isSuccess, mutate } = useMutation({
        mutationFn: async (attempt: string) => {
            const answer = await answerInTime(
                () =>
                    submitOrderAgain({ fromLink, key: attempt, order, owner }),
                LONGEST_WAIT_FOR_ORDER_MS,
            );
            if (answer !== true) {
                throw new Unanswered(answer);
            }
        },
        mutationKey,
        networkMode: 'always',
        onError: (error) => {
            if (!(error instanceof Unanswered)) {
                throw error;
            }
            showMessage({ kind: 'error', text: error.text });
        },
        onSuccess: () => {
            if (fromLink) {
                forgetKeyOfLink(order.number);
                replaceAddress(routes.cart);
            } else {
                openAddress(routes.cart);
            }
        },
    });

    function orderAgain(): void {
        if (client.isMutating({ mutationKey }) === 0 && !isSuccess) {
            key.current ??= fromLink
                ? keyOfLink(order.number)
                : crypto.randomUUID();
            mutate(key.current);
        }
    }

    return { isBusy: isPending || isSuccess, orderAgain };
}
