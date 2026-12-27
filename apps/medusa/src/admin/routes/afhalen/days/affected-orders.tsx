import { Badge, Button, Heading, Text } from '@medusajs/ui';
import { pickupText } from '@minomarkt/emails/lib/dutch';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { Role } from '@minomarkt/shared/values/people';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { OwnerOnly } from '~/admin/components/access/owner-only';
import { StateBadge } from '~/admin/components/orders/state-badge';
import { ASKS_AGAIN, LIVE_QUERY } from '~/admin/lib/fresh';
import { actionsFor, OrderAction } from '~/admin/lib/orders/actions-per-state';
import { DayAnswer } from '~/admin/lib/orders/answers';
import { askOrders, ORDER_ADDRESSES } from '~/admin/lib/orders/api';
import { ORDER_KEYS } from '~/admin/lib/orders/query-keys';
import { readOrders } from '~/admin/lib/orders/read';
import { useOrderAnswer } from '~/admin/lib/orders/use-order-answer';

import type { BoardTabProps } from '../board/board-frame.tsx';

type OrderToTell = DayAnswer['toTell'][number];

function ToldButton({ orderId }: { readonly orderId: string }) {
    const key = useRef(crypto.randomUUID());
    const [isRunning, setIsRunning] = useState(false);
    const { show, take } = useOrderAnswer();
    const { t } = useTranslation('orders');

    async function tell(): Promise<void> {
        setIsRunning(true);
        const asked = await askOrders(
            ORDER_ADDRESSES.notes(orderId),
            OrderForStaff,
            { body: { key: key.current, text: t('days.toldNote') } },
        );
        setIsRunning(false);
        if (asked.outcome === 'answered') {
            key.current = crypto.randomUUID();
            take(asked.answer);
        } else if (asked.outcome === 'refused') {
            show(asked.refusal);
        }
    }

    return (
        <Button
            isLoading={isRunning}
            onClick={() => void tell()}
            size="small"
            variant="secondary"
        >
            {t('actions.customerTold')}
        </Button>
    );
}

function AffectedOrder({
    affected: { isMoved, isTold, order },
    onOpen,
}: BoardTabProps & { readonly affected: OrderToTell }) {
    const { t } = useTranslation('orders');
    const { id, name, number, phone, pickup, state } = order;
    const canMove = actionsFor(state, Role.Owner).includes(OrderAction.Move);
    return (
        <li className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
            <div>
                <div className="flex flex-wrap items-center gap-2">
                    <Link
                        aria-label={t('card.open', { number })}
                        className="txt-compact-small-plus text-ui-fg-interactive"
                        to={`/orders/${id}`}
                    >
                        #{number}
                    </Link>
                    <StateBadge state={state} />
                    {isMoved && (
                        <Badge size="2xsmall">{t('days.isMoved')}</Badge>
                    )}
                    {isTold && (
                        <Badge color="green" size="2xsmall">
                            {t('days.isTold')}
                        </Badge>
                    )}
                </div>
                <Text size="small">
                    {pickup === null ? t('card.noTime') : pickupText(pickup)}
                </Text>
                <Text size="small">
                    {name || t('order.erased')}
                    {phone !== '' && (
                        <>
                            {' · '}
                            <a className="underline" href={`tel:${phone}`}>
                                {phone}
                            </a>
                        </>
                    )}
                </Text>
            </div>
            <div className="flex flex-wrap gap-2">
                {canMove && (
                    <OwnerOnly>
                        <Button
                            onClick={() =>
                                onOpen({
                                    action: OrderAction.Move,
                                    orderId: id,
                                })
                            }
                            size="small"
                            variant="secondary"
                        >
                            {t('move.confirm')}
                        </Button>
                    </OwnerOnly>
                )}
                {!isTold && <ToldButton orderId={id} />}
            </div>
        </li>
    );
}

export function AffectedOrders({
    day,
    onOpen,
}: BoardTabProps & { readonly day: Day }) {
    const client = useQueryClient();
    const { t } = useTranslation('orders');
    const { data, isError, refetch } = useQuery({
        queryFn: () =>
            readOrders(
                ORDER_ADDRESSES.day(day),
                DayAnswer,
                client.getQueryData(ORDER_KEYS.day(day)) !== undefined,
            ),
        queryKey: ORDER_KEYS.day(day),
        ...ASKS_AGAIN,
        ...LIVE_QUERY,
    });
    if (data === undefined) {
        return isError ? (
            <div role="alert">
                <Text size="small">{t('faults.list')}</Text>
                <Button
                    onClick={() => void refetch()}
                    size="small"
                    variant="transparent"
                >
                    {t('faults.retry')}
                </Button>
            </div>
        ) : (
            <Text role="status" size="small">
                {t('board.wait')}
            </Text>
        );
    }
    const { toTell } = data;
    return (
        <section className="flex flex-col gap-y-3">
            <Heading level="h3">
                {t('days.affected', { count: toTell.length })}
            </Heading>
            {toTell.length === 0 ? (
                <Text size="small">{t('empty.closedDay')}</Text>
            ) : (
                <>
                    <Text size="small">{t('days.notTold')}</Text>
                    <ul className="flex flex-col gap-y-3">
                        {toTell.map((affected) => (
                            <AffectedOrder
                                affected={affected}
                                key={affected.order.id}
                                onOpen={onOpen}
                            />
                        ))}
                    </ul>
                </>
            )}
        </section>
    );
}
