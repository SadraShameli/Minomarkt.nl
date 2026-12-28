'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import { type Query, type QueryKey, useQuery } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import {
    type ReactNode,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';

import { Arrived } from '~/components/motion/enter';
import { useCart } from '~/features/cart';
import { askCart } from '~/features/cart/server/cart-actions';
import { CustomerReviews } from '~/features/measuring';
import { answerInTime } from '~/lib/answer-in-time';
import { onDemand } from '~/lib/on-demand';
import { useAskedAgain, useLiveView } from '~/lib/query/handed-over';

import { claimReviewQuestion } from './actions';
import { keepKey, putKeyBack, takeKeyOutOfAddress } from './kept-key';
import { shownOrder } from './order-query';
import type { ShownOrder } from './shown-order';
import type { OrderSurroundings } from './whole-order';

interface SeenOrder {
    readonly around: OrderSurroundings;
    readonly first: ReactNode;
    readonly owner: Id | null;
}

const lateOrder = onDemand(() => import('./late-order'));

function pauseUntilNext({
    state: { data, dataUpdateCount, errorUpdateCount },
}: Query<ShownOrder, Error, ShownOrder, QueryKey>): number | false {
    if (!data?.following) {
        return false;
    }
    const { mostQuestions, pauseMs } = data.following;
    const asked = dataUpdateCount + errorUpdateCount - 1;
    return mostQuestions !== null && asked >= mostQuestions ? false : pauseMs;
}

function OrderInSight({ around, first, owner }: SeenOrder) {
    const { order } = around;
    const { store } = useCart();
    const asked = shownOrder(lateOrder, order, owner, useLocale());
    const { data: shown } = useQuery({
        ...asked,
        ...useAskedAgain(),
        refetchInterval: pauseUntilNext,
    });
    const live = useLiveView(asked.queryKey, shown, lateOrder);
    const [news, setNews] = useState('');
    const spoken = shown?.spoken;
    const isReceived = shown?.isReceived ?? false;
    const before = useRef({ isReceived, spoken });

    const follow = useEffectEvent(async (): Promise<void> => {
        const known = before.current;
        before.current = { isReceived, spoken };
        if (spoken !== undefined && spoken !== known.spoken) {
            setNews(spoken);
        }
        if (isReceived && !known.isReceived) {
            const cart = await answerInTime(() => askCart(null));
            if (typeof cart !== 'string') {
                store.take(cart);
            }
        }
    });

    useEffect(() => {
        void follow();
    }, [isReceived, spoken]);

    useEffect(() => {
        keepKey(order.key);
    });

    return (
        shown && (
            <>
                {live ? (
                    <Arrived>
                        <live.view.WholeOrder
                            around={around}
                            shown={live.answer}
                        />
                    </Arrived>
                ) : (
                    first
                )}
                <p aria-live="polite" className="sr-only">
                    {news}
                </p>
                {shown.review && (
                    <CustomerReviews
                        claimQuestion={() => claimReviewQuestion(order)}
                        cleanAddress={() => takeKeyOutOfAddress(order.key)}
                        {...shown.review}
                    />
                )}
            </>
        )
    );
}

export function FollowOrder({
    children,
    seen: given,
}: {
    readonly children?: ReactNode;
    readonly seen: SeenOrder | null;
}) {
    const [seen, setSeen] = useState(given);
    if (seen === null && given !== null) {
        setSeen(given);
    }

    useEffect(() => {
        if (seen === null) {
            putKeyBack();
        }
    }, [seen]);

    return seen === null ? children : <OrderInSight {...seen} />;
}
