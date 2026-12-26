import { StatusBadge } from '@medusajs/ui';
import { OrderState } from '@minomarkt/shared/values/order';
import { useTranslation } from 'react-i18next';

const COLORS = {
    [OrderState.WaitingForPayment]: 'grey',
    [OrderState.PaymentExpired]: 'grey',
    [OrderState.Received]: 'blue',
    [OrderState.Preparing]: 'orange',
    [OrderState.Ready]: 'green',
    [OrderState.PickedUp]: 'grey',
    [OrderState.NotPickedUp]: 'orange',
    [OrderState.CancelRequested]: 'orange',
    [OrderState.Cancelled]: 'grey',
} as const satisfies Readonly<Record<OrderState, string>>;

export function StateBadge({ state }: { readonly state: OrderState }) {
    const { t } = useTranslation('orders');
    return (
        <StatusBadge
            className="shrink-0 whitespace-nowrap"
            color={COLORS[state]}
        >
            {t(`states.${state}`)}
        </StatusBadge>
    );
}
