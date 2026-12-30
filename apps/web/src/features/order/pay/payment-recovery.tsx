import { useTranslations } from 'next-intl';

import { PlainLink } from '~/components/page/plain-link';
import {
    type AskedOrder,
    privateAddress,
} from '~/features/order/order-address';

export function PaymentRecovery({ order }: { order: AskedOrder | null }) {
    const t = useTranslations('order.pay');

    if (!order) {
        return null;
    }
    return (
        <div role="status">
            <PlainLink
                className="mt-space-12-14 inline-block link-line-always font-bold"
                href={privateAddress(order)}
            >
                {t('recovery')}
            </PlainLink>
        </div>
    );
}
