import { Button, Container, Heading, Text } from '@medusajs/ui';
import { amountText } from '@minomarkt/emails/lib/dutch';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { SeveralOrders } from '../../../components/orders/several-orders.tsx';
import { ChooseReady, Tick, useSelection } from '../hand-over/selection.tsx';
import {
    BoardFrame,
    type BoardTabProps,
    Cards,
    NewOrders,
} from './board-frame.tsx';
import { useBoard } from './use-board.ts';

const FILTERS = [
    'all',
    'now',
    'laterToday',
    'future',
    'noTime',
    'earlier',
] as const;

export function Open({ onOpen }: BoardTabProps) {
    const [filter, setFilter] = useState<string>('all');
    const query = useBoard({ filter });
    const listed =
        query.data?.open.groups.flatMap(({ orders }) => orders) ?? [];
    const selection = useSelection(listed);
    const { t } = useTranslation('orders');
    return (
        <div className="flex flex-col gap-y-3">
            <div
                aria-label={t('board.filterLabel')}
                className="flex flex-wrap gap-2"
                role="group"
            >
                {FILTERS.map((name) => (
                    <Button
                        aria-pressed={filter === name}
                        key={name}
                        onClick={() => setFilter(name)}
                        size="small"
                        variant={filter === name ? 'primary' : 'secondary'}
                    >
                        {t(`board.filters.${name}`)}
                    </Button>
                ))}
            </div>
            <BoardFrame query={query}>
                {({ open, toHandOver }) => (
                    <>
                        <NewOrders key={filter} orders={listed} />
                        <Container className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4">
                            <Text size="small" weight="plus">
                                {t('board.count', { count: open.count })}
                            </Text>
                            <Text size="small">
                                {t('card.total', {
                                    amount: amountText(open.totalCents),
                                })}
                            </Text>
                            <ChooseReady
                                ready={toHandOver.filter((id) =>
                                    listed.some((order) => order.id === id),
                                )}
                                selection={selection}
                            />
                        </Container>
                        {open.groups.length === 0 && (
                            <Text size="small">{t('empty.open')}</Text>
                        )}
                        {open.groups.map(({ group, orders }) => (
                            <section
                                className="flex flex-col gap-y-3"
                                key={group}
                            >
                                <Heading level="h2">
                                    {t(`board.groups.${group}`)} (
                                    {orders.length})
                                </Heading>
                                <Cards
                                    onOpen={onOpen}
                                    orders={orders}
                                    tick={(order) => (
                                        <Tick
                                            order={order}
                                            selection={selection}
                                        />
                                    )}
                                />
                            </section>
                        ))}
                    </>
                )}
            </BoardFrame>
            <SeveralOrders
                chosen={selection.chosen}
                onDone={selection.clear}
            />
        </div>
    );
}
