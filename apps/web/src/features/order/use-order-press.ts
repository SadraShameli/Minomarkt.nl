import type { Id } from '@minomarkt/shared/shapes/basics';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import { useRef } from 'react';

import { showMessage } from '~/components/messages';
import { usePageOwner } from '~/features/account/frame/page-owner';
import { LONGEST_WAIT_FOR_ORDER_MS } from '~/lib/answer-in-time';
import { openAddress } from '~/lib/i18n/open-address';
import { answered, Unanswered } from '~/lib/query/answered';
import { queryKeys } from '~/lib/query/query-keys';
import { routes } from '~/lib/routes';
import { useFreshPage } from '~/lib/use-fresh-page';

import type { AskedOrder } from './order-address';
import { orderKey } from './order-query';
import { AfterPress, type PressAnswer } from './press-answer';

export interface OrderPress {
    readonly key: string;
    readonly order: AskedOrder;
    readonly owner: Id | null;
}

export function useOrderPress(
    order: AskedOrder,
    submit: (press: OrderPress) => Promise<PressAnswer>,
    onLookedAgain?: () => void,
) {
    const client = useQueryClient();
    const owner = usePageOwner();
    const key = useRef<string | null>(null);
    const queryKey = orderKey(order, owner, useLocale());
    const mutationKey = [...queryKey, 'press'];
    useFreshPage();

    async function lookAgain(): Promise<void> {
        const isFollowed =
            client
                .getQueryCache()
                .find({ exact: true, queryKey })
                ?.isActive() ?? false;
        if (!isFollowed) {
            window.location.reload();
            return;
        }
        key.current = null;
        await Promise.all([
            client.invalidateQueries({ queryKey }),
            ...(owner === null
                ? []
                : [
                      queryKeys.orders(owner),
                      queryKeys.accountOverviews(owner),
                      queryKeys.allPoints(owner),
                  ].map((touched) =>
                      client.invalidateQueries({ queryKey: touched }),
                  )),
        ]);
        onLookedAgain?.();
    }

    const { isPending, isSuccess, data, mutate } = useMutation({
        mutationFn: (attempt: string) =>
            answered(
                () => submit({ key: attempt, order, owner }),
                LONGEST_WAIT_FOR_ORDER_MS,
            ),
        mutationKey,
        networkMode: 'always',
        onError: (error) => {
            if (!(error instanceof Unanswered)) {
                throw error;
            }
            showMessage({ kind: 'error', text: error.text });
        },
        onSuccess: async (answer) => {
            switch (answer.after) {
                case AfterPress.LookAgain: {
                    await lookAgain();
                    break;
                }
                case AfterPress.Stay: {
                    if (!answer.isUnknown) {
                        key.current = null;
                    }
                    showMessage({ kind: 'error', text: answer.text });
                    break;
                }
                case AfterPress.ToCart: {
                    openAddress(routes.cart);
                }
            }
        },
    });
    const isLeaving = isSuccess && data.after === AfterPress.ToCart;

    function press(): void {
        if (client.isMutating({ mutationKey }) === 0 && !isLeaving) {
            key.current ??= crypto.randomUUID();
            mutate(key.current);
        }
    }

    return { isBusy: isPending || isLeaving, press };
}
