import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminOrder,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { InlineTip, Text } from '@medusajs/ui';
import { pickupText } from '@minomarkt/emails/lib/dutch';
import { attentionText } from '@minomarkt/emails/lib/order-texts';
import { amountText } from '@minomarkt/shared/amounts';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { OrderState } from '@minomarkt/shared/values/order';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { LiveKind } from '~/lib/live-change';
import { OldContent } from '../components/old-content.tsx';
import { OrderActions } from '../components/orders/order-actions.tsx';
import { OrderSection } from '../components/orders/order-section.tsx';
import {
    type OpenWindow,
    OrderWindows,
} from '../components/orders/order-windows.tsx';
import { StateBadge } from '../components/orders/state-badge.tsx';
import { useLive } from '../lib/live.ts';
import { momentText } from '../lib/moment-text.ts';
import { ORDER_KEYS } from '../lib/orders/query-keys.ts';
import { useOrder } from '../lib/orders/use-order.ts';

function Status({ order }: { readonly order: OrderForStaff }) {
    const [opened, setOpened] = useState<OpenWindow | null>(null);
    const { t } = useTranslation('orders');
    const {
        attention,
        heldUntil,
        id,
        pickup,
        placedAt,
        state,
        toCollectCents,
    } = order;
    return (
        <>
            {attention.length > 0 && (
                <InlineTip
                    label={t('order.attention')}
                    role="alert"
                    variant="warning"
                >
                    <ul>
                        {attention.map((point, place) => (
                            <li key={`${point.kind}-${place}`}>
                                {attentionText(point, order) ??
                                    t('order.welcomeTwice')}
                            </li>
                        ))}
                    </ul>
                </InlineTip>
            )}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <StateBadge state={state} />
                <Text size="small" weight="plus">
                    {pickup === null ? t('card.noTime') : pickupText(pickup)}
                </Text>
            </div>
            <Text className="text-ui-fg-subtle" size="small">
                {t('order.orderedOn', { time: momentText(placedAt) })}
            </Text>
            {state === OrderState.WaitingForPayment && heldUntil !== null && (
                <Text size="small">
                    {t('order.heldUntil', { time: momentText(heldUntil) })}
                </Text>
            )}
            {toCollectCents > 0 && (
                <Text size="small" weight="plus">
                    {t('order.toCollect', {
                        amount: amountText(toCollectCents),
                    })}
                </Text>
            )}
            <OrderActions
                onOpen={(action) => setOpened({ action, orderId: id })}
                order={order}
            />
            <OrderWindows onClose={() => setOpened(null)} window={opened} />
        </>
    );
}

export default function OrderStatus({
    data: { id },
}: DetailWidgetProps<AdminOrder>) {
    useLive([LiveKind.Order, LiveKind.Refund], [ORDER_KEYS.order(id)]);
    const query = useOrder(id);
    return (
        <div className="flex flex-col gap-y-3">
            <OldContent query={query} />
            <OrderSection orderId={id} title="status">
                {(order) => <Status order={order} />}
            </OrderSection>
        </div>
    );
}

export const config = defineWidgetConfig({
    id: 'order-status',
    zone: 'order.details',
});
