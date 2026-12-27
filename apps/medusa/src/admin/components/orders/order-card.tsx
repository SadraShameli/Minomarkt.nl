import { ChatBubbleLeftRight } from '@medusajs/icons';
import { Container, Text } from '@medusajs/ui';
import { pickupText } from '@minomarkt/emails/lib/dutch';
import { PAY_METHOD_NAMES } from '@minomarkt/emails/lib/names';
import { amountText } from '@minomarkt/shared/amounts';
import { choiceText } from '@minomarkt/shared/choices/choice-text';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import { PayState, WayToPay } from '@minomarkt/shared/values/order';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { StateBadge } from './state-badge';

interface OrderCardProps {
    readonly actions: ReactNode;
    readonly order: OrderInShort;
    readonly tick?: ReactNode;
}

function Money({ order }: Pick<OrderCardProps, 'order'>) {
    const { t } = useTranslation('orders');
    const { method, payState, toCollectCents, totalCents, way } = order;
    const isPaid = payState === PayState.Paid && toCollectCents === 0;
    const name =
        method === null
            ? way === WayToPay.Cash
                ? PAY_METHOD_NAMES[WayToPay.Cash]
                : null
            : PAY_METHOD_NAMES[method];
    return (
        <div>
            <Text size="small">
                {t('card.total', { amount: amountText(totalCents) })}
            </Text>
            {toCollectCents > 0 && (
                <Text size="small" weight="plus">
                    {t('board.toCollect', {
                        amount: amountText(toCollectCents),
                    })}
                </Text>
            )}
            {isPaid && (
                <Text size="small">
                    {name === null
                        ? t('card.paid')
                        : t('board.paidWith', { method: name })}
                </Text>
            )}
            {!isPaid && toCollectCents === 0 && (
                <Text size="small">{t(`payStates.${payState}`)}</Text>
            )}
        </div>
    );
}

export function OrderCard({ actions, order, tick }: OrderCardProps) {
    const { t } = useTranslation('orders');
    const { customerNote, dishes, id, name, number, phone, pickup, state } =
        order;
    return (
        <Container className="flex flex-col gap-y-4 p-4">
            <div className="flex items-start justify-between gap-x-4">
                <div className="flex items-start gap-x-3">
                    {tick}
                    <div>
                        <Link
                            aria-label={t('card.open', { number })}
                            className="txt-compact-medium-plus text-ui-fg-interactive"
                            to={`/orders/${id}`}
                        >
                            #{number}
                        </Link>
                        <Text size="small" weight="plus">
                            {pickup === null
                                ? t('card.noTime')
                                : pickupText(pickup)}
                        </Text>
                    </div>
                </div>
                <div className="flex shrink-0 items-center gap-x-2">
                    {order.hasStaffNote && (
                        <ChatBubbleLeftRight
                            aria-label={t('card.note')}
                            role="img"
                        />
                    )}
                    <StateBadge state={state} />
                </div>
            </div>
            <Text size="small">
                <bdi>{name || t('order.erased')}</bdi>
                {phone !== '' && (
                    <>
                        {' · '}
                        <a className="underline" href={`tel:${phone}`}>
                            {phone}
                        </a>
                    </>
                )}
            </Text>
            <ul className="txt-small">
                {dishes.map((dish, place) => (
                    <li key={`${dish.name}-${place}`}>
                        {dish.pieces}× {dish.name}
                        {dish.choices.length > 0 && (
                            <span className="text-ui-fg-subtle">
                                {' '}
                                ({dish.choices.map(choiceText).join(', ')})
                            </span>
                        )}
                    </li>
                ))}
            </ul>
            {customerNote !== '' && (
                <Text dir="auto" size="small" weight="plus">
                    {customerNote}
                </Text>
            )}
            <Money order={order} />
            {actions}
        </Container>
    );
}
