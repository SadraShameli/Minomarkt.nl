import { Container, Heading } from '@medusajs/ui';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { NotRead } from '~/admin/components/not-read';
import { useOrder } from '~/admin/lib/orders/use-order';

interface OrderSectionProps {
    readonly children: (order: OrderForStaff) => ReactNode;
    readonly orderId: string;
    readonly title:
        'amounts' | 'customer' | 'history' | 'notes' | 'payments' | 'status';
}

export function OrderSection({ children, orderId, title }: OrderSectionProps) {
    const query = useOrder(orderId);
    const { data } = query;
    const { t } = useTranslation('orders');
    return (
        <Container className="flex flex-col gap-y-4 px-6 py-4">
            <Heading level="h2">{t(`order.sections.${title}`)}</Heading>
            {data === undefined ? <NotRead query={query} /> : children(data)}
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
            <dd className="txt-small text-right">
                <bdi>{children}</bdi>
            </dd>
        </div>
    );
}
