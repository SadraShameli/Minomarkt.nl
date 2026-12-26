import { Button, Container, InlineTip, Skeleton, Text } from '@medusajs/ui';
import { timeOf } from '@minomarkt/shared/dates';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { OrderActions } from '../../../components/orders/order-actions.tsx';
import { OrderCard } from '../../../components/orders/order-card.tsx';
import type { OpenWindow } from '../../../components/orders/order-windows.tsx';
import type { BoardAnswer } from '../../../lib/orders/answers.ts';
import type { BoardQuery } from './use-board.ts';

const WAITING_CARDS = 3;

export interface BoardTabProps {
    readonly onOpen: (window: OpenWindow) => void;
}

export function BoardFrame({
    children,
    query: { data, isError, refetch },
}: {
    readonly children: (board: BoardAnswer) => ReactNode;
    readonly query: BoardQuery;
}) {
    const { t } = useTranslation('orders');
    if (data === undefined && !isError) {
        return (
            <div
                aria-label={t('board.wait')}
                className="flex flex-col gap-y-3"
                role="status"
            >
                {Array.from({ length: WAITING_CARDS }, (_, place) => (
                    <Skeleton className="h-40 w-full" key={place} />
                ))}
            </div>
        );
    }
    return (
        <>
            {isError && (
                <InlineTip
                    label={t('refund.warning')}
                    role="alert"
                    variant="warning"
                >
                    {data === undefined
                        ? t('faults.list')
                        : t('faults.offline', {
                              time: timeOf(new Date(data.readAt)),
                          })}
                    <Button
                        onClick={() => void refetch()}
                        size="small"
                        variant="transparent"
                    >
                        {t('faults.retry')}
                    </Button>
                </InlineTip>
            )}
            {data?.broken.map(({ id, number }) => (
                <Container className="p-4" key={id}>
                    <Text size="small" weight="plus">
                        {t('board.number', { number })}
                    </Text>
                    <Text size="small">{t('board.broken')}</Text>
                </Container>
            ))}
            {data !== undefined && children(data)}
        </>
    );
}

export function Cards({
    onOpen,
    orders,
    tick,
}: BoardTabProps & {
    readonly orders: readonly OrderInShort[];
    readonly tick?: (order: OrderInShort) => ReactNode;
}) {
    return (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {orders.map((order) => (
                <OrderCard
                    actions={
                        <OrderActions
                            onOpen={(action) =>
                                onOpen({ action, orderId: order.id })
                            }
                            order={order}
                        />
                    }
                    key={order.id}
                    order={order}
                    tick={tick?.(order)}
                />
            ))}
        </div>
    );
}

export function NewOrders({
    orders,
}: {
    readonly orders: readonly OrderInShort[];
}) {
    const known = useRef<ReadonlySet<string> | null>(null);
    const [text, setText] = useState('');
    const { t } = useTranslation('orders');

    useEffect(() => {
        const before = known.current;
        const added = orders.filter(
            ({ id }) => before !== null && !before.has(id),
        );
        known.current = new Set([
            ...(before ?? []),
            ...orders.map(({ id }) => id),
        ]);
        if (added.length > 0) {
            setText(
                t('board.newOrders', {
                    numbers: added.map(({ number }) => `#${number}`).join(', '),
                }),
            );
        }
    }, [orders, t]);

    return (
        <p aria-live="polite" className="sr-only">
            {text}
        </p>
    );
}
