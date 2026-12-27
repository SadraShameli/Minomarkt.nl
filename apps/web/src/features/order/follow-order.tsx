'use client';

import {
    type ReactNode,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';

import { useCart } from '~/features/cart';
import { askCart } from '~/features/cart/server/cart-actions';
import { CustomerReviews } from '~/features/measuring';
import { answerInTime } from '~/lib/answer-in-time';

import { claimReviewQuestion } from './actions';
import { askOrder } from './ask-order';
import { keepKey, putKeyBack, takeKeyOutOfAddress } from './kept-key';
import type { AskedOrder } from './order-address';
import type { ShownOrder } from './order-shown';

function watchSight(tell: () => void): () => void {
    document.addEventListener('visibilitychange', tell);
    return () => {
        document.removeEventListener('visibilitychange', tell);
    };
}

function isSeen(): boolean {
    return document.visibilityState === 'visible';
}

function useFollowing(
    { following }: Pick<ShownOrder, 'following'>,
    ask: () => Promise<void>,
): void {
    const isInSight = useSyncExternalStore(watchSight, isSeen, () => true);
    const [questions, setQuestions] = useState(0);
    const [isAsking, setIsAsking] = useState(false);
    const askedAt = useRef<number | null>(null);
    const pauseMs = following?.pauseMs ?? null;
    const mostQuestions = following?.mostQuestions ?? null;

    const askNow = useEffectEvent(async (): Promise<void> => {
        askedAt.current = performance.now();
        setIsAsking(true);
        await ask();
        setQuestions((asked) => asked + 1);
        setIsAsking(false);
    });

    useEffect(() => {
        const isDone = mostQuestions !== null && questions >= mostQuestions;
        if (pauseMs === null || isAsking || isDone || !isInSight) {
            return undefined;
        }
        askedAt.current ??= performance.now();
        const passed = performance.now() - askedAt.current;
        const timer = window.setTimeout(
            () => {
                void askNow();
            },
            Math.max(0, pauseMs - passed),
        );
        return () => {
            window.clearTimeout(timer);
        };
    }, [isAsking, isInSight, mostQuestions, pauseMs, questions]);
}

function OrderInSight({
    first,
    order,
}: {
    readonly first: ShownOrder;
    readonly order: AskedOrder;
}) {
    const { store } = useCart();
    const [shown, setShown] = useState(first);
    const [news, setNews] = useState('');
    const { content, review } = shown;

    useFollowing(shown, async () => {
        const answer = await answerInTime(() => askOrder(order));
        if (answer === null || typeof answer === 'string') {
            return;
        }
        setShown(answer);
        if (answer.spoken !== shown.spoken) {
            setNews(answer.spoken);
        }
        if (answer.isReceived && !shown.isReceived) {
            const cart = await answerInTime(() => askCart(null));
            if (typeof cart !== 'string') {
                store.take(cart);
            }
        }
    });

    useEffect(() => {
        keepKey(order.key);
    });

    return (
        <>
            {content}
            <p aria-live="polite" className="sr-only">
                {news}
            </p>
            {review && (
                <CustomerReviews
                    claimQuestion={() => claimReviewQuestion(order)}
                    cleanAddress={() => takeKeyOutOfAddress(order.key)}
                    {...review}
                />
            )}
        </>
    );
}

export function FollowOrder({
    children,
    first,
    order,
}: {
    readonly children?: ReactNode;
    readonly first: ShownOrder | null;
    readonly order: AskedOrder | null;
}) {
    const [seen, setSeen] = useState(first && order ? { first, order } : null);
    if (seen === null && first && order) {
        setSeen({ first, order });
    }

    useEffect(() => {
        if (seen === null) {
            putKeyBack();
        }
    }, [seen]);

    return seen === null ? children : <OrderInSight {...seen} />;
}
