import { Button, Container, Heading, Text } from '@medusajs/ui';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useOrder } from '../../lib/orders/use-order.ts';

interface OrderSectionProps {
    readonly children: (order: OrderForStaff) => ReactNode;
    readonly orderId: string;
    readonly title:
        | 'amounts'
        | 'customer'
        | 'history'
        | 'notes'
        | 'payments'
        | 'status';
}

export function OrderSection({
    children,
    orderId,
    title,
}: OrderSectionProps) {
    const { data, isError, refetch } = useOrder(orderId);
    const { t } = useTranslation('orders');
    return (
        <Container className="flex flex-col gap-y-4 px-6 py-4">
            <Heading level="h2">{t(`order.sections.${title}`)}</Heading>
            {data !== undefined && children(data)}
            {data === undefined && !isError && (
                <Text role="status" size="small">
                    {t('order.wait')}
                </Text>
            )}
            {data === undefined && isError && (
                <div
                    className="flex flex-col items-start gap-y-3"
                    role="alert"
                >
                    <Text size="small">{t('faults.list')}</Text>
                    <Button
                        onClick={() => void refetch()}
                        size="small"
                        variant="secondary"
                    >
                        {t('faults.retry')}
                    </Button>
                </div>
            )}
        </Container>
    );
}

export function Fact({
    children,
    label,
}: {
    readonly children: ReactNode;
    readonly label: string;
}) {
    return (
        <div className="flex justify-between gap-x-4">
            <dt className="txt-small text-ui-fg-subtle">{label}</dt>
            <dd className="txt-small text-right">{children}</dd>
        </div>
    );
}
