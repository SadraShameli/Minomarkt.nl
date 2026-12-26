import { Container, Heading, Label, RadioGroup, Text } from '@medusajs/ui';
import { amountText } from '@minomarkt/emails/lib/dutch';
import { OrderState } from '@minomarkt/shared/values/order';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { StateBadge } from '../../../components/orders/state-badge.tsx';
import { BoardFrame, type BoardTabProps, Cards } from './board-frame.tsx';
import { useBoard } from './use-board.ts';

const SHOWN = ['open', 'finished', 'all'] as const;

export function Today({ onOpen }: BoardTabProps) {
    const id = useId();
    const [shown, setShown] = useState<string>('open');
    const query = useBoard({ shown });
    const { t } = useTranslation('orders');
    return (
        <div className="flex flex-col gap-y-3">
            <RadioGroup
                aria-label={t('board.shownLabel')}
                className="flex flex-wrap gap-x-6"
                onValueChange={setShown}
                value={shown}
            >
                {SHOWN.map((value) => (
                    <div className="flex items-center gap-x-2" key={value}>
                        <RadioGroup.Item id={`${id}-${value}`} value={value} />
                        <Label htmlFor={`${id}-${value}`} size="small">
                            {t(`board.shown.${value}`)}
                        </Label>
                    </div>
                ))}
            </RadioGroup>
            <BoardFrame query={query}>
                {({ day }) => (
                    <>
                        <Container className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4">
                            <Text size="small" weight="plus">
                                {t('board.count', { count: day.count })}
                            </Text>
                            <Text size="small">
                                {t('card.total', {
                                    amount: amountText(day.totalCents),
                                })}
                            </Text>
                            <Text size="small">
                                {t('board.average', {
                                    amount: amountText(day.averageCents),
                                })}
                            </Text>
                            {Object.values(OrderState).map((state) => {
                                const count = day.perState[state] ?? 0;
                                return count === 0 ? null : (
                                    <span
                                        className="txt-small flex items-center gap-x-1"
                                        key={state}
                                    >
                                        {count}
                                        <StateBadge state={state} />
                                    </span>
                                );
                            })}
                        </Container>
                        {day.times.length === 0 && (
                            <Text size="small">
                                {t(
                                    day.count === 0
                                        ? 'empty.today'
                                        : 'empty.open',
                                )}
                            </Text>
                        )}
                        {day.times.map(({ end, orders, start }) => (
                            <section
                                className="flex flex-col gap-y-3"
                                key={`${start}-${end}`}
                            >
                                <Heading level="h2">
                                    {start}–{end}
                                </Heading>
                                <Cards onOpen={onOpen} orders={orders} />
                            </section>
                        ))}
                    </>
                )}
            </BoardFrame>
        </div>
    );
}
