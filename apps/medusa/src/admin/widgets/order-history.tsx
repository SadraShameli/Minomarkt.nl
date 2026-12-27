import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type { AdminOrder, DetailWidgetProps } from '@medusajs/framework/types';
import { Button, Text } from '@medusajs/ui';
import { CHANNEL_NAMES } from '@minomarkt/emails/lib/names';
import { historyText } from '@minomarkt/emails/lib/order-texts';
import { momentText } from '@minomarkt/shared/format';
import type { HistoryEntry } from '@minomarkt/shared/shapes/order';
import { HistoryKind } from '@minomarkt/shared/values/order';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { OrderSection } from '~/admin/components/orders/order-section';

const FIRST_SHOWN = 15;

function Entry({ entry }: { readonly entry: HistoryEntry }) {
    const { t } = useTranslation('orders');
    const text =
        entry.kind === HistoryKind.Message
            ? t('order.message', {
                  state: t(`order.messageStates.${entry.state}`),
                  way: CHANNEL_NAMES[entry.by],
              })
            : historyText(entry);
    const reason = 'reason' in entry ? entry.reason : '';
    return (
        <li className="border-b pb-3">
            <Text className="whitespace-pre-wrap" dir="auto" size="small">
                {text}
            </Text>
            {reason !== '' && (
                <Text dir="auto" size="small">
                    {reason}
                </Text>
            )}
            <Text className="text-ui-fg-subtle" size="small">
                {momentText(entry.at)} ·{' '}
                {entry.person?.name ?? t('order.system')}
            </Text>
        </li>
    );
}

function History({ history }: { readonly history: readonly HistoryEntry[] }) {
    const [isWhole, setIsWhole] = useState(false);
    const { t } = useTranslation('orders');
    const shown = isWhole ? history : history.slice(0, FIRST_SHOWN);
    return (
        <>
            <ol className="flex flex-col gap-y-3">
                {shown.map((entry, place) => (
                    <Entry
                        entry={entry}
                        key={`${entry.kind}-${entry.at}-${place}`}
                    />
                ))}
            </ol>
            {shown.length < history.length && (
                <Button
                    className="self-start"
                    onClick={() => setIsWhole(true)}
                    size="small"
                    variant="secondary"
                >
                    {t('order.historyAll', { count: history.length })}
                </Button>
            )}
        </>
    );
}

export default function OrderHistory({
    data: { id },
}: DetailWidgetProps<AdminOrder>) {
    return (
        <OrderSection orderId={id} title="history">
            {({ history }) => <History history={history} />}
        </OrderSection>
    );
}

export const config = defineWidgetConfig({
    id: 'order-history',
    zone: 'order.details',
});
