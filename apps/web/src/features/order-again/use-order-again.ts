import type { ActionKey } from '@minomarkt/shared/shapes/basics';
import { useQueryClient } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import { useRef, useState } from 'react';

import { usePageOwner } from '~/features/account/frame/page-owner';
import { useCart } from '~/features/cart';
import { WishKind } from '~/features/cart/wish-kind';
import { useRouter } from '~/lib/i18n/navigation';
import { useMove } from '~/lib/moving';
import type { Asking } from '~/lib/query/ask-own';
import { queryKeys } from '~/lib/query/query-keys';
import { routes } from '~/lib/routes';
import type { OrderAccess } from '~/server/shop';

const FRESH_FOR_MS = 30_000;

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
    const { cartClient } = useCart();
    const locale = useLocale();
    const move = useMove();
    const owner = usePageOwner();
    const queries = useQueryClient();
    const router = useRouter();
    const key = useRef<ActionKey | null>(null);
    const isAsked = useRef(false);
    const [isBusy, setIsBusy] = useState(false);
    const { number } = order;

    const items = {
        networkMode: 'always',
        queryFn: async (asking: Asking) => {
            const { askAgainItems } = await import('./ask-again');
            return askAgainItems(order, owner, asking);
        },
        queryKey: queryKeys.orderAgain(owner, number, locale),
        staleTime: FRESH_FOR_MS,
    } as const;

    async function add(): Promise<void> {
        key.current ??= fromLink ? keyOfLink(number) : crypto.randomUUID();
        const isAnswered = await cartClient.orderAgain(
            {
                fromLink,
                key: key.current,
                kind: WishKind.OrderAgain,
                order: { key: order.key, number },
            },
            queries.query(items).then((again) => ({ again: again.items })),
            owner,
        );
        if (isAnswered) {
            key.current = null;
            if (fromLink) {
                forgetKeyOfLink(number);
            }
        }
        isAsked.current = false;
        setIsBusy(false);
    }

    return {
        isBusy,
        orderAgain: (): void => {
            if (isAsked.current) {
                return;
            }
            isAsked.current = true;
            setIsBusy(true);
            void add();
            move(() => {
                if (fromLink) {
                    router.replace(routes.cart);
                } else {
                    router.push(routes.cart);
                }
            });
        },
        prepare: (): void => {
            queries.query(items).catch(() => undefined);
        },
    };
}
